"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, count, eq, inArray, isNull, ne, sql, sum } from "drizzle-orm";
import { db, users, projects, proposals, contracts, milestones, tasks, conversations, conversationMembers, messages, reports, userRoles, invitations, notifications } from "@/db";
import { currentUser } from "./auth";
import { allow } from "./rate-limit";
import { isId } from "./queries";
import { notify } from "./notify";
import { isLocale } from "./i18n";
import type { State } from "./actions";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const loc = (f: FormData) => { const l = f.get("locale"); return isLocale(l) ? l : "en"; };
const me = async (f: FormData) => (await currentUser()) ?? redirect(`/${loc(f)}/login`);
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Locks the contract and returns it only to one of its two parties. */
async function party(tx: Tx, id: string, userId: string) {
  if (!isId(id)) return null;
  const [c] = await tx.select().from(contracts).where(eq(contracts.id, id)).for("update");
  return c && (c.clientId === userId || c.freelancerId === userId) ? c : null;
}
const other = (c: { clientId: string; freelancerId: string }, userId: string) => (c.clientId === userId ? c.freelancerId : c.clientId);
const done = (): State => { revalidatePath("/", "layout"); return { notice: "saved" }; };

export async function hire(f: FormData) {
  const { user } = await me(f), id = str(f, "id");
  if (!isId(id) || !user.emailVerifiedAt) return;
  const contractId = await db.transaction(async (tx) => {
    const [x] = await tx.select().from(proposals).where(eq(proposals.id, id));
    if (!x) return null;
    const [p] = await tx.select().from(projects).where(and(eq(projects.id, x.projectId), eq(projects.clientId, user.id))).for("update");
    if (!p || p.deletedAt || p.status === "removed" || p.status === "draft") return null;
    const [fl] = await tx.select().from(users).where(eq(users.id, x.freelancerId));
    if (fl?.status !== "active" || fl.deletedAt) return null;
    const hired = async () => (await tx.select({ n: count() }).from(proposals).where(and(eq(proposals.projectId, p.id), eq(proposals.status, "accepted"))))[0].n;
    if ((await hired()) >= p.freelancersNeeded) return null;
    const ok = await tx.update(proposals).set({ status: "accepted" }).where(and(eq(proposals.id, id), inArray(proposals.status, ["submitted", "viewed", "shortlisted"]))).returning();
    if (!ok.length) return null;
    const [c] = await tx.insert(contracts).values({ proposalId: id, clientId: user.id, freelancerId: x.freelancerId, amount: ok[0].price, currency: ok[0].currency, status: "in_progress", dueAt: new Date(Date.now() + ok[0].deliveryDays * 864e5) }).returning();
    const [room] = await tx.insert(conversations).values({ contractId: c.id }).returning();
    await tx.insert(conversationMembers).values([{ conversationId: room.id, userId: user.id }, { conversationId: room.id, userId: x.freelancerId }]);
    if ((await hired()) >= p.freelancersNeeded) await tx.update(projects).set({ status: "closed" }).where(eq(projects.id, p.id));
    return c.id;
  });
  revalidatePath("/", "layout");
  if (contractId) {
    const [c] = await db.select().from(contracts).where(eq(contracts.id, contractId));
    await notify(c.freelancerId, "n_hired", `/contracts/${contractId}`);
  }
  if (contractId) redirect(`/${loc(f)}/contracts/${contractId}`);
}

export async function addItem(_: State, f: FormData): Promise<State> {
  const { user } = await me(f), id = str(f, "contractId"), kind = str(f, "kind"), text = str(f, "text");
  const limit = kind === "message" ? 4000 : 160;
  if (!text || text.length > limit || !["message", "task", "milestone"].includes(kind)) return { error: "e_invalid" };
  if (!(await allow(`work:${user.id}`, 60, 10))) return { error: "e_rate" };
  let to = "";
  const error = await db.transaction(async (tx) => {
    const c = await party(tx, id, user.id);
    if (!c) return "e_invalid" as const;
    to = other(c, user.id);
    if (kind === "message") {
      const [room] = await tx.select().from(conversations).where(eq(conversations.contractId, id));
      const members = await tx.select().from(conversationMembers).where(eq(conversationMembers.conversationId, room.id));
      if (members.some((m) => m.blocked)) return "e_blocked" as const;
      await tx.insert(messages).values({ conversationId: room.id, senderId: user.id, body: text });
    } else if (c.status !== "in_progress") return "e_invalid" as const;
    else if (kind === "task") await tx.insert(tasks).values({ contractId: id, title: text });
    else {
      const amount = Math.round(Number(str(f, "amount")) * 100);
      const [{ total }] = await tx.select({ total: sum(milestones.amount) }).from(milestones).where(and(eq(milestones.contractId, id), ne(milestones.status, "cancelled")));
      if (c.clientId !== user.id || !(amount > 0) || Number(total ?? 0) + amount > c.amount) return "e_milestone" as const;
      await tx.insert(milestones).values({ contractId: id, title: text, amount, status: "in_progress" });
    }
    return null;
  });
  if (error) return { error };
  await notify(to, kind === "message" ? "n_message" : "n_contract", `/contracts/${id}`);
  return done();
}

export async function advance(f: FormData) {
  const { user } = await me(f), id = str(f, "contractId"), item = str(f, "id"), to = str(f, "to");
  let peer = "";
  await db.transaction(async (tx) => {
    const c = await party(tx, id, user.id);
    if (c?.status === "in_progress") peer = other(c, user.id);
    if (!c || c.status !== "in_progress") return;
    const client = c.clientId === user.id;
    if (to === "complete") {
      const all = await tx.select().from(milestones).where(and(eq(milestones.contractId, id), ne(milestones.status, "cancelled")));
      if (client && all.length && all.every((m) => m.status === "completed")) await tx.update(contracts).set({ status: "completed" }).where(eq(contracts.id, id));
      return;
    }
    if (to === "cancel") {
      await tx.update(contracts).set({ status: "cancelled" }).where(eq(contracts.id, id));
      await tx.update(milestones).set({ status: "cancelled" }).where(and(eq(milestones.contractId, id), ne(milestones.status, "completed")));
      if (c.proposalId) await tx.update(proposals).set({ status: "expired" }).where(eq(proposals.id, c.proposalId)); // frees the hiring slot
      return;
    }
    if (!isId(item)) return;
    if (to === "toggle") await tx.update(tasks).set({ completedAt: sql`case when ${tasks.completedAt} is null then now() end` }).where(and(eq(tasks.id, item), eq(tasks.contractId, id)));
    const where = (from: ("in_progress" | "submitted" | "revision_requested")[]) => and(eq(milestones.id, item), eq(milestones.contractId, id), inArray(milestones.status, from));
    if (to === "submitted" && !client) await tx.update(milestones).set({ status: "submitted" }).where(where(["in_progress", "revision_requested"]));
    if (to === "completed" && client) await tx.update(milestones).set({ status: "completed", approvedAt: new Date() }).where(where(["submitted"]));
    if (to === "revision_requested" && client) await tx.update(milestones).set({ status: "revision_requested" }).where(where(["submitted"]));
  });
  if (peer && to !== "toggle") await notify(peer, "n_contract", `/contracts/${id}`);
  revalidatePath("/", "layout");
}

/** "blocked" on a member row means that member has blocked the conversation. */
export async function safety(f: FormData) {
  const { user } = await me(f), id = str(f, "contractId"), to = str(f, "to");
  if (!(await allow(`safety:${user.id}`, 20, 60))) return;
  await db.transaction(async (tx) => {
    const c = await party(tx, id, user.id);
    if (!c) return;
    if (to === "report") await tx.insert(reports).values({ reporterId: user.id, entityType: "user", entityId: c.clientId === user.id ? c.freelancerId : c.clientId, reason: `Reported from contract ${id}` });
    else {
      const [room] = await tx.select().from(conversations).where(eq(conversations.contractId, id));
      await tx.update(conversationMembers).set({ blocked: to === "block" }).where(and(eq(conversationMembers.conversationId, room.id), eq(conversationMembers.userId, user.id)));
    }
  });
  revalidatePath("/", "layout");
}

export async function invite(_: State, f: FormData): Promise<State> {
  const { user, roles } = await me(f), projectId = str(f, "projectId"), freelancerId = str(f, "freelancerId");
  if (!roles.includes("client") || !user.emailVerifiedAt || !isId(projectId) || !isId(freelancerId) || freelancerId === user.id) return { error: "e_invalid" };
  if (!(await allow(`invite:${user.id}`, 30, 1440))) return { error: "e_rate" };
  const [p] = await db.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.clientId, user.id), eq(projects.status, "open"), isNull(projects.deletedAt)));
  const [fl] = await db.select({ id: users.id }).from(users).innerJoin(userRoles, and(eq(userRoles.userId, users.id), eq(userRoles.role, "freelancer"))).where(and(eq(users.id, freelancerId), eq(users.status, "active"), isNull(users.deletedAt)));
  if (!p || !fl) return { error: "e_invalid" };
  const added = await db.insert(invitations).values({ projectId, freelancerId }).onConflictDoNothing().returning();
  if (added.length) await notify(freelancerId, "n_invite", `/projects/${projectId}`);
  return done();
}
export async function markRead(f: FormData) {
  const { user } = await me(f);
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  revalidatePath("/", "layout");
}
