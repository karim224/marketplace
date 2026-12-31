"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { authenticator } from "otplib";
import { z } from "zod";
import { db, users, userRoles, sessions, authTokens, freelancerProfiles, clientProfiles, skills, freelancerSkills, categories, auditLogs } from "@/db";
import { createSession, destroySession, getSession, currentUser, clientIp } from "./auth";
import { allow } from "./rate-limit";
import { newToken, sha256, encrypt, decrypt } from "./crypto";
import { sendEmail } from "./email";
import { isLocale, type Locale } from "./i18n";

export type State = { error?: string; notice?: string; codes?: string[] };
const loc = (f: FormData): Locale => { const l = f.get("locale"); return isLocale(l) ? l : "en"; };
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const password = z.string().min(10).refine((p) => Buffer.byteLength(p) <= 72); // bcrypt ignores beyond 72 bytes
const emailS = z.string().trim().toLowerCase().email().max(254);
const DUMMY = bcrypt.hashSync("timing-equaliser", 12);
const audit = async (actorId: string, action: string) => db.insert(auditLogs).values({ actorId, action, ip: await clientIp() });
async function me(f: FormData) { return (await currentUser()) ?? redirect(`/${loc(f)}/login`); }

async function mailToken(user: { id: string; email: string }, purpose: "verify_email" | "reset_password", locale: Locale) {
  const token = newToken();
  await db.update(authTokens).set({ usedAt: new Date() }).where(and(eq(authTokens.userId, user.id), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt)));
  await db.insert(authTokens).values({ userId: user.id, purpose, tokenHash: sha256(token), expiresAt: new Date(Date.now() + (purpose === "reset_password" ? 3_600_000 : 86_400_000)) });
  const path = purpose === "reset_password" ? "reset-password" : "verify-email";
  return sendEmail(user.email, purpose === "reset_password" ? "Reset your password" : "Verify your email", `${process.env.APP_URL}/${locale}/${path}?token=${token}`);
}
/** Atomically marks a token used; returns the user id only the first time. */
async function useToken(token: string, purpose: "verify_email" | "reset_password") {
  const [r] = await db.update(authTokens).set({ usedAt: new Date() })
    .where(and(eq(authTokens.tokenHash, sha256(token)), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())))
    .returning({ userId: authTokens.userId });
  return r?.userId;
}

export async function register(_: State, f: FormData): Promise<State> {
  const l = loc(f);
  const p = z.object({ fullName: z.string().min(2).max(100), email: emailS, password, country: z.string().min(2).max(60),
    phone: z.string().regex(/^(\+?[0-9 ]{7,20})?$/), type: z.enum(["freelancer", "client", "both"]), terms: z.literal("on") })
    .safeParse({ fullName: str(f, "fullName"), email: str(f, "email"), password: String(f.get("password")), country: str(f, "country"), phone: str(f, "phone"), type: str(f, "type"), terms: f.get("terms") });
  if (!p.success) return { error: "e_invalid" };
  if (p.data.password !== f.get("confirm")) return { error: "e_match" };
  if (!(await allow(`register:${await clientIp()}`, process.env.TRUST_PROXY === "1" ? 5 : 100, 60))) return { error: "e_rate" };
  const { type, password: pw, terms: _t, ...rest } = p.data;
  const passwordHash = await bcrypt.hash(pw, 12);
  const user = await db.transaction(async (tx) => {
    const [u] = await tx.insert(users).values({ ...rest, passwordHash, locale: l, activeRole: type === "client" ? "client" : "freelancer", termsAcceptedAt: new Date() }).onConflictDoNothing({ target: users.email }).returning();
    if (!u) return null;
    for (const r of type === "both" ? (["freelancer", "client"] as const) : [type]) {
      await tx.insert(userRoles).values({ userId: u.id, role: r });
      await tx.insert(r === "freelancer" ? freelancerProfiles : clientProfiles).values({ userId: u.id });
    }
    return u;
  });
  if (!user) return { error: "e_exists" };
  await mailToken(user, "verify_email", l); // the dashboard offers a resend if this fails
  await createSession(user.id, false);
  redirect(`/${l}/dashboard`);
}

export async function login(_: State, f: FormData): Promise<State> {
  const l = loc(f), email = str(f, "email").toLowerCase(), pw = String(f.get("password") ?? "");
  if (!(await allow(`login:${email}:${await clientIp()}`, 8))) return { error: "e_rate" };
  const [u] = await db.select().from(users).where(and(eq(users.email, email), isNull(users.deletedAt)));
  const ok = await bcrypt.compare(pw, u?.passwordHash ?? DUMMY);
  if (!u || !ok || u.status !== "active") return { error: "e_creds" };
  await createSession(u.id, u.totpEnabled);
  redirect(`/${l}/${u.totpEnabled ? "two-factor" : "dashboard"}`);
}

/** Accepts a TOTP code (never twice) or a single-use recovery code. */
async function secondFactor(userId: string, input: string) {
  return db.transaction(async (tx) => {
    const [u] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!u?.totpSecretEnc) return false;
    if (/^\d{6}$/.test(input)) {
      const delta = authenticator.clone({ window: 1 }).checkDelta(input, decrypt(u.totpSecretEnc));
      if (delta === null) return false;
      const step = Math.floor(Date.now() / 30_000) + delta;
      if (u.totpLastStep !== null && step <= u.totpLastStep) return false;
      await tx.update(users).set({ totpLastStep: step }).where(eq(users.id, userId));
      return true;
    }
    const h = sha256(input.toLowerCase());
    if (!u.recoveryCodeHashes.includes(h)) return false;
    await tx.update(users).set({ recoveryCodeHashes: u.recoveryCodeHashes.filter((c) => c !== h) }).where(eq(users.id, userId));
    return true;
  });
}
export async function verifyTwoFactor(_: State, f: FormData): Promise<State> {
  const l = loc(f), s = await getSession();
  if (!s?.session.mfaPending) redirect(`/${l}/login`);
  if (!(await allow(`2fa:${s.user.id}`, 6))) return { error: "e_rate" };
  if (!(await secondFactor(s.user.id, str(f, "code")))) return { error: "e_code" };
  await destroySession(); // rotate the token after privilege change
  await createSession(s.user.id, false);
  redirect(`/${l}/dashboard`);
}
export async function logout(f: FormData) { await destroySession(); redirect(`/${loc(f)}`); }

export async function forgotPassword(_: State, f: FormData): Promise<State> {
  const e = emailS.safeParse(f.get("email"));
  if (!e.success) return { error: "e_invalid" };
  if (!(await allow(`forgot:${e.data}`, 3, 60))) return { error: "e_rate" };
  const [u] = await db.select().from(users).where(eq(users.email, e.data));
  if (u) await mailToken(u, "reset_password", loc(f));
  return { notice: "n_reset" };
}
export async function resetPassword(_: State, f: FormData): Promise<State> {
  const p = password.safeParse(f.get("password"));
  if (!p.success) return { error: "e_invalid" };
  if (p.data !== f.get("confirm")) return { error: "e_match" };
  const userId = await useToken(str(f, "token"), "reset_password");
  if (!userId) return { error: "e_token" };
  await db.update(users).set({ passwordHash: await bcrypt.hash(p.data, 12) }).where(eq(users.id, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await audit(userId, "password.reset");
  return { notice: "n_reset_done" };
}
export async function verifyEmail(_: State, f: FormData): Promise<State> {
  const userId = await useToken(str(f, "token"), "verify_email");
  if (!userId) return { error: "e_token" };
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return { notice: "n_verified" };
}
export async function resendVerification(_: State, f: FormData): Promise<State> {
  const { user } = await me(f);
  if (!(await allow(`verify:${user.id}`, 3, 60))) return { error: "e_rate" };
  return (await mailToken(user, "verify_email", loc(f))) ? { notice: "n_sent" } : { error: "e_mail" };
}

export async function switchRole(f: FormData) {
  const { user, roles } = await me(f), r = z.enum(["freelancer", "client"]).parse(f.get("role"));
  if (!roles.includes(r)) {
    await db.insert(userRoles).values({ userId: user.id, role: r }).onConflictDoNothing();
    await db.insert(r === "freelancer" ? freelancerProfiles : clientProfiles).values({ userId: user.id }).onConflictDoNothing();
  }
  await db.update(users).set({ activeRole: r }).where(eq(users.id, user.id));
  revalidatePath(`/${loc(f)}`, "layout");
}
export async function saveAccount(_: State, f: FormData): Promise<State> {
  const { user } = await me(f);
  const p = z.object({ fullName: z.string().min(2).max(100), country: z.string().min(2).max(60), phone: z.string().regex(/^(\+?[0-9 ]{7,20})?$/) })
    .safeParse({ fullName: str(f, "fullName"), country: str(f, "country"), phone: str(f, "phone") });
  if (!p.success) return { error: "e_invalid" };
  await db.update(users).set({ ...p.data, ...(p.data.phone !== user.phone ? { phoneVerifiedAt: null } : {}) }).where(eq(users.id, user.id));
  revalidatePath("/", "layout");
  return { notice: "saved" };
}
const blank = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" ? null : v), s.nullable());
export async function saveFreelancer(_: State, f: FormData): Promise<State> {
  const { user, roles } = await me(f);
  if (!roles.includes("freelancer")) return { error: "e_invalid" };
  const p = z.object({ title: blank(z.string().max(120)), bio: blank(z.string().max(3000)), categoryId: blank(z.string().uuid()), experience: blank(z.enum(["beginner", "intermediate", "expert"])), languages: blank(z.string().max(200)), rate: blank(z.coerce.number().positive().max(1_000_000)), currency: z.enum(["EGP", "USD"]) })
    .safeParse(Object.fromEntries(["title", "bio", "categoryId", "experience", "languages", "rate", "currency"].map((k) => [k, str(f, k)])));
  const names = [...new Set(str(f, "skills").split(/[,،]/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
  if (!p.success || names.length > 20 || names.some((n) => n.length > 40)) return { error: "e_invalid" };
  const { rate, ...d } = p.data;
  if (d.categoryId && !(await db.select().from(categories).where(eq(categories.id, d.categoryId))).length) return { error: "e_invalid" };
  await db.transaction(async (tx) => {
    await tx.update(freelancerProfiles).set({ ...d, hourlyRate: rate === null ? null : Math.round(rate * 100), available: f.get("available") === "on" }).where(eq(freelancerProfiles.userId, user.id));
    await tx.delete(freelancerSkills).where(eq(freelancerSkills.userId, user.id));
    for (const name of names) {
      const [s] = await tx.insert(skills).values({ name }).onConflictDoUpdate({ target: skills.name, set: { name: sql`excluded.name` } }).returning();
      await tx.insert(freelancerSkills).values({ userId: user.id, skillId: s.id });
    }
  });
  revalidatePath("/", "layout");
  return { notice: "saved" };
}
export async function saveClient(_: State, f: FormData): Promise<State> {
  const { user, roles } = await me(f);
  if (!roles.includes("client")) return { error: "e_invalid" };
  const p = z.object({ kind: z.enum(["individual", "company"]), companyName: blank(z.string().max(120)), industry: blank(z.string().max(80)), website: blank(z.string().url().max(200).regex(/^https?:\/\//)), currency: z.enum(["EGP", "USD"]) })
    .safeParse(Object.fromEntries(["kind", "companyName", "industry", "website", "currency"].map((k) => [k, str(f, k)])));
  if (!p.success || (p.data.kind === "company" && !p.data.companyName)) return { error: "e_invalid" };
  await db.update(clientProfiles).set(p.data).where(eq(clientProfiles.userId, user.id));
  revalidatePath("/", "layout");
  return { notice: "saved" };
}

export async function changePassword(_: State, f: FormData): Promise<State> {
  const { user, session } = await me(f);
  if (!(await allow(`pw:${user.id}`, 6))) return { error: "e_rate" };
  const p = password.safeParse(f.get("password"));
  if (!p.success) return { error: "e_invalid" };
  if (p.data !== f.get("confirm")) return { error: "e_match" };
  if (!(await bcrypt.compare(String(f.get("current")), user.passwordHash))) return { error: "e_password" };
  await db.update(users).set({ passwordHash: await bcrypt.hash(p.data, 12) }).where(eq(users.id, user.id));
  await db.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.id, session.id)));
  await audit(user.id, "password.change");
  return { notice: "saved" };
}
export async function startTwoFactor(f: FormData) {
  const { user } = await me(f);
  if (!user.totpEnabled) await db.update(users).set({ totpSecretEnc: encrypt(authenticator.generateSecret()) }).where(eq(users.id, user.id));
  revalidatePath(`/${loc(f)}/settings/security`);
}
export async function enableTwoFactor(_: State, f: FormData): Promise<State> {
  const { user, session } = await me(f);
  if (user.totpEnabled) return { error: "e_invalid" };
  if (!(await allow(`2fa:${user.id}`, 6))) return { error: "e_rate" };
  if (!/^\d{6}$/.test(str(f, "code")) || !(await secondFactor(user.id, str(f, "code")))) return { error: "e_code" };
  const codes = Array.from({ length: 8 }, () => newToken(8).toLowerCase());
  await db.update(users).set({ totpEnabled: true, recoveryCodeHashes: codes.map(sha256) }).where(eq(users.id, user.id));
  await db.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.id, session.id)));
  await audit(user.id, "2fa.enable");
  return { codes }; // no revalidate: the codes must stay on screen
}
export async function disableTwoFactor(_: State, f: FormData): Promise<State> {
  const { user } = await me(f);
  if (!(await allow(`2fa:${user.id}`, 6))) return { error: "e_rate" };
  if (!(await bcrypt.compare(String(f.get("current")), user.passwordHash))) return { error: "e_password" };
  if (!(await secondFactor(user.id, str(f, "code")))) return { error: "e_code" };
  await db.update(users).set({ totpEnabled: false, totpSecretEnc: null, totpLastStep: null, recoveryCodeHashes: [] }).where(eq(users.id, user.id));
  await audit(user.id, "2fa.disable");
  revalidatePath(`/${loc(f)}/settings/security`);
  return { notice: "saved" };
}
export async function signOutOthers(f: FormData) {
  const { user, session } = await me(f);
  await db.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.id, session.id)));
  revalidatePath(`/${loc(f)}/settings/security`);
}
