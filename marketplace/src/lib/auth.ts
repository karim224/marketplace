import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, sessions, users, userRoles } from "@/db";
import { newToken, sha256 } from "./crypto";
import type { Locale } from "./i18n";

const COOKIE = "session";
export async function clientIp() {
  if (process.env.TRUST_PROXY !== "1") return "direct";
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
export async function createSession(userId: string, mfaPending: boolean) {
  const token = newToken();
  const maxAge = mfaPending ? 600 : 60 * 60 * 24 * 14;
  await db.insert(sessions).values({ userId, mfaPending, tokenHash: sha256(token), ip: await clientIp(),
    userAgent: (await headers()).get("user-agent")?.slice(0, 200), expiresAt: new Date(Date.now() + maxAge * 1000) });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://localhost"), path: "/", maxAge });
}
export async function destroySession() {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
}
/** Includes sessions still waiting for the second factor. Only the 2FA step should use this. */
export const getSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ session: sessions, user: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date()), eq(users.status, "active"), isNull(users.deletedAt)));
  if (!row) return null;
  const roles = (await db.select().from(userRoles).where(eq(userRoles.userId, row.user.id))).map((r) => r.role);
  return { ...row, roles };
});
export async function currentUser() {
  const s = await getSession();
  return s && !s.session.mfaPending ? s : null;
}
export async function requireUser(locale: Locale) {
  return (await currentUser()) ?? redirect(`/${locale}/login`);
}
