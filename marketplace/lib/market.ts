"use server";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, users, categories, skills, projects, projectSkills, proposals, portfolioItems, attachments } from "@/db";
import { currentUser } from "./auth";
import { notify } from "./notify";
import { allow } from "./rate-limit";
import { isLocale } from "./i18n";
import { LIMITS, MAX_BYTES, prepare, type Kind } from "./files";
import { putObject, deleteObject } from "./storage";
import { isAccepting, isId } from "./queries";
import type { State } from "./actions";

const loc = (f: FormData) => { const l = f.get("locale"); return isLocale(l) ? l : "en"; };
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
async function me(f: FormData) { return (await currentUser()) ?? redirect(`/${loc(f)}/login`); }
const refresh = () => revalidatePath("/", "layout");
const blank = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" ? null : v), s.nullable());
const currency = z.enum(["EGP", "USD"]);
const amount = z.coerce.number().positive().max(10_000_000);
const minor = (v: number | null) => (v === null ? null : Math.round(v * 100));
const httpUrl = z.string().url().max(300).regex(/^https?:\/\//);
const pick = (f: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, str(f, k)]));
const categoryExists = async (id: string) => (await db.select({ id: categories.id }).from(categories).where(eq(categories.id, id))).length > 0;

// ── Files ──
/** The entity a file hangs on must belong to the uploader. */
async function owns(userId: string, kind: Kind, id: string) {
  if (kind === "avatar" || kind === "cover") return id === userId;
  if (!isId(id)) return false;
  const q = kind === "portfolio" ? db.select({ id: portfolioItems.id }).from(portfolioItems).where(and(eq(portfolioItems.id, id), eq(portfolioItems.userId, userId), isNull(portfolioItems.deletedAt)))
    : kind === "project" ? db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, id), eq(projects.clientId, userId), isNull(projects.deletedAt), inArray(projects.status, ["draft", "open"])))
    : db.select({ id: proposals.id }).from(proposals).where(and(eq(proposals.id, id), eq(proposals.freelancerId, userId), inArray(proposals.status, ["submitted", "viewed"])));
  return (await q).length > 0;
}
export async function uploadFile(_: State, f: FormData): Promise<State> {
  const { user } = await me(f);
  const kind = str(f, "kind") as Kind, id = str(f, "entityId"), file = f.get("file");
  if (!Object.hasOwn(LIMITS, kind) || !(file instanceof File) || !(await owns(user.id, kind, id))) return { error: "e_invalid" };
  if (file.size > MAX_BYTES) return { error: "e_file" };
  if (!(await allow(`upload:${user.id}`, 40, 60))) return { error: "e_rate" };
  const out = await prepare(Buffer.from(await file.arrayBuffer()), kind);
  if (!out) return { error: "e_file" };
  const key = `${user.id}/${randomUUID()}.${out.ext}`;
  await putObject(key, out.data, out.mime);
  const single = kind === "avatar" || kind === "cover";
  const name = `${file.name.replace(/\.[^.]*$/, "").replace(/[\u0000-\u001f\/\\]/g, "").slice(0, 80) || "file"}.${out.ext}`;
  const result = await db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for("update"); // serialises this user's uploads
    const where = and(eq(attachments.entityType, kind), eq(attachments.entityId, id), isNull(attachments.deletedAt));
    const old = await tx.select().from(attachments).where(where);
    if (!single && old.length >= LIMITS[kind]) return null;
    const [total] = await tx.select({ n: count() }).from(attachments).where(and(eq(attachments.ownerId, user.id), isNull(attachments.deletedAt)));
    if (!single && total.n >= 200) return null;
    if (single) await tx.update(attachments).set({ deletedAt: new Date() }).where(where);
    await tx.insert(attachments).values({ ownerId: user.id, entityType: kind, entityId: id, storageKey: key, fileName: name, mimeType: out.mime, size: out.data.length, scanStatus: out.scan });
    return single ? old : [];
  }).catch(async (e) => { await deleteObject(key); throw e; });
  if (!result) { await deleteObject(key); return { error: "e_limit" }; }
  await Promise.all(result.map((a) => deleteObject(a.storageKey).catch(() => {})));
  refresh();
  return { notice: "saved" };
}
export async function deleteFile(f: FormData) {
  const { user } = await me(f), id = str(f, "id");
  if (!isId(id)) return;
  const [a] = await db.select().from(attachments).where(and(eq(attachments.id, id), eq(attachments.ownerId, user.id), isNull(attachments.deletedAt)));
  if (!a || !(await owns(user.id, a.entityType as Kind, a.entityId))) return;
  await db.update(attachments).set({ deletedAt: new Date() }).where(eq(attachments.id, id));
  await deleteObject(a.storageKey).catch(() => {});
  refresh();
}

// ── Portfolio ──
export async function savePortfolio(_: State, f: FormData): Promise<State> {
  const { user, roles } = await me(f), id = str(f, "id");
  if (!roles.includes("freelancer")) return { error: "e_invalid" };
  const p = z.object({ title: z.string().min(3).max(120), description: blank(z.string().max(3000)), categoryId: blank(z.string().uuid()), tools: blank(z.string().max(200)), url: blank(httpUrl), completed: blank(z.string().date()) })
    .safeParse(pick(f, ["title", "description", "categoryId", "tools", "url", "completed"]));
  if (!p.success || (p.data.categoryId && !(await categoryExists(p.data.categoryId)))) return { error: "e_invalid" };
  const { completed, ...d } = p.data;
  const values = { ...d, completedAt: completed ? new Date(completed) : null, isPublic: f.get("isPublic") === "on" };
  if (id) {
    if (!isId(id)) return { error: "e_invalid" };
    const done = await db.update(portfolioItems).set(values).where(and(eq(portfolioItems.id, id), eq(portfolioItems.userId, user.id), isNull(portfolioItems.deletedAt))).returning({ id: portfolioItems.id });
    if (!done.length) return { error: "e_invalid" };
    refresh();
    return { notice: "saved" };
  }
  const [{ n }] = await db.select({ n: count() }).from(portfolioItems).where(and(eq(portfolioItems.userId, user.id), isNull(portfolioItems.deletedAt)));
  if (n >= 30) return { error: "e_limit" };
  const [row] = await db.insert(portfolioItems).values({ ...values, userId: user.id }).returning();
  redirect(`/${loc(f)}/portfolio/${row.id}`);
}
export async function deletePortfolio(f: FormData) {
  const { user } = await me(f), id = str(f, "id");
  if (!isId(id)) return;
  const done = await db.update(portfolioItems).set({ deletedAt: new Date() }).where(and(eq(portfolioItems.id, id), eq(portfolioItems.userId, user.id))).returning();
  if (done.length) {
    const gone = await db.update(attachments).set({ deletedAt: new Date() }).where(and(eq(attachments.entityType, "portfolio"), eq(attachments.entityId, id), isNull(attachments.deletedAt))).returning();
    await Promise.all(gone.map((a) => deleteObject(a.storageKey).catch(() => {})));
  }
  redirect(`/${loc(f)}/portfolio`);
}

// ── Projects ──
export async function saveProject(_: State, f: FormData): Promise<State> {
  const { user, roles } = await me(f), id = str(f, "id");
  if (!roles.includes("client")) return { error: "e_invalid" };
  if (!user.emailVerifiedAt) return { error: "e_verify" };
  const p = z.object({ title: z.string().min(10).max(120), description: z.string().min(30).max(8000), categoryId: z.string().uuid(), paymentType: z.enum(["fixed", "hourly", "milestone"]), budgetMin: blank(amount), budgetMax: blank(amount), currency, duration: blank(z.string().max(80)), experience: blank(z.enum(["beginner", "intermediate", "expert"])), needed: z.coerce.number().int().min(1).max(20), deadline: blank(z.string().date()) })
    .safeParse(pick(f, ["title", "description", "categoryId", "paymentType", "budgetMin", "budgetMax", "currency", "duration", "experience", "needed", "deadline"]));
  const names = [...new Set(str(f, "skills").split(/[,،]/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
  if (!p.success || names.length > 15 || names.some((n) => n.length > 40) || !(await categoryExists(p.data.categoryId))) return { error: "e_invalid" };
  const { budgetMin, budgetMax, needed, deadline, ...d } = p.data;
  if (budgetMin !== null && budgetMax !== null && budgetMin > budgetMax) return { error: "e_budget" };
  const proposalDeadline = deadline ? new Date(`${deadline}T23:59:59Z`) : null;
  if (proposalDeadline && proposalDeadline < new Date()) return { error: "e_deadline" };
  if (!id && !(await allow(`project:${user.id}`, 10, 1440))) return { error: "e_rate" };
  const values = { ...d, budgetMin: minor(budgetMin), budgetMax: minor(budgetMax), freelancersNeeded: needed, proposalDeadline, negotiable: f.get("negotiable") === "on" };
  const saved = await db.transaction(async (tx) => {
    let pid = id;
    if (id) {
      if (!isId(id)) return null;
      const [old] = await tx.select().from(projects).where(and(eq(projects.id, id), eq(projects.clientId, user.id), isNull(projects.deletedAt))).for("update");
      if (!old || (old.status !== "draft" && old.status !== "open")) return null;
      const [{ n }] = await tx.select({ n: count() }).from(proposals).where(eq(proposals.projectId, id));
      // Existing offers were priced against these, so they are frozen once anyone has applied.
      if (n && (old.currency !== values.currency || old.paymentType !== values.paymentType)) return "locked";
      await tx.update(projects).set(values).where(eq(projects.id, id));
      await tx.delete(projectSkills).where(eq(projectSkills.projectId, id));
    } else {
      const [row] = await tx.insert(projects).values({ ...values, clientId: user.id }).returning();
      pid = row.id;
    }
    for (const name of names) {
      const [s] = await tx.insert(skills).values({ name }).onConflictDoUpdate({ target: skills.name, set: { name: sql`excluded.name` } }).returning();
      await tx.insert(projectSkills).values({ projectId: pid, skillId: s.id });
    }
    return pid;
  });
  if (saved === "locked") return { error: "e_locked" };
  if (!saved) return { error: "e_invalid" };
  refresh();
  redirect(`/${loc(f)}/projects/${saved}`);
}
export async function setProjectStatus(f: FormData) {
  const { user } = await me(f), id = str(f, "id"), to = str(f, "to");
  if (!isId(id)) return;
  const mine = and(eq(projects.id, id), eq(projects.clientId, user.id), isNull(projects.deletedAt));
  if (to === "open" && user.emailVerifiedAt) await db.update(projects).set({ status: "open", proposalDeadline: sql`case when ${projects.proposalDeadline} > now() then ${projects.proposalDeadline} end` }).where(and(mine, inArray(projects.status, ["draft", "closed"])));
  if (to === "closed") await db.update(projects).set({ status: "closed" }).where(and(mine, eq(projects.status, "open")));
  if (to === "deleted") {
    const done = await db.update(projects).set({ deletedAt: new Date() }).where(and(mine, eq(projects.status, "draft"))).returning();
    if (done.length) redirect(`/${loc(f)}/my-projects`);
  }
  refresh();
}

// ── Proposals ──
export async function saveProposal(_: State, f: FormData): Promise<State> {
  const { user, roles } = await me(f), projectId = str(f, "projectId");
  if (!roles.includes("freelancer") || !isId(projectId)) return { error: "e_invalid" };
  if (!user.emailVerifiedAt) return { error: "e_verify" };
  const p = z.object({ coverLetter: z.string().min(50).max(5000), price: amount, deliveryDays: z.coerce.number().int().min(1).max(730) })
    .safeParse(pick(f, ["coverLetter", "price", "deliveryDays"]));
  if (!p.success) return { error: "e_proposal" };
  if (!(await allow(`proposal:${user.id}`, 30, 1440))) return { error: "e_rate" };
  const error = await db.transaction(async (tx) => {
    // The share lock stops the client closing the project between this check and the write.
    const [project] = await tx.select().from(projects).where(eq(projects.id, projectId)).for("share");
    if (!project || !isAccepting(project) || project.inviteOnly || project.clientId === user.id) return "e_closed";
    const [client] = await tx.select().from(users).where(eq(users.id, project.clientId));
    if (client?.status !== "active" || client.deletedAt) return "e_closed";
    const values = { coverLetter: p.data.coverLetter, price: minor(p.data.price)!, deliveryDays: p.data.deliveryDays, currency: project.currency };
    const mine = await tx.select().from(proposals).where(and(eq(proposals.projectId, projectId), eq(proposals.freelancerId, user.id))).for("update");
    if (mine.some((m) => m.status === "rejected")) return "e_rejected";
    const active = mine.find((m) => m.status !== "withdrawn" && m.status !== "expired");
    if (active) {
      if (active.status !== "submitted" && active.status !== "viewed") return "e_frozen";
      await tx.update(proposals).set({ ...values, status: "submitted" }).where(eq(proposals.id, active.id));
    } else {
      const done = await tx.insert(proposals).values({ ...values, projectId, freelancerId: user.id }).onConflictDoNothing().returning();
      if (!done.length) return "e_invalid";
    }
    return null;
  });
  if (error) return { error };
  const [owner] = await db.select({ id: projects.clientId }).from(projects).where(eq(projects.id, projectId));
  await notify(owner.id, "n_proposal", `/projects/${projectId}`);
  refresh();
  return { notice: "saved" };
}
export async function withdrawProposal(f: FormData) {
  const { user } = await me(f), id = str(f, "id");
  if (!isId(id)) return;
  await db.update(proposals).set({ status: "withdrawn" }).where(and(eq(proposals.id, id), eq(proposals.freelancerId, user.id), inArray(proposals.status, ["submitted", "viewed", "shortlisted"])));
  refresh();
}
export async function reviewProposal(f: FormData) {
  const { user } = await me(f), id = str(f, "id"), to = z.enum(["shortlisted", "rejected"]).parse(f.get("to"));
  if (!isId(id)) return;
  await db.update(proposals).set({ status: to }).where(and(eq(proposals.id, id), inArray(proposals.status, to === "rejected" ? ["submitted", "viewed", "shortlisted"] : ["submitted", "viewed"]),
    sql`exists (select 1 from ${projects} where ${projects.id} = ${proposals.projectId} and ${projects.clientId} = ${user.id})`));
  refresh();
}
