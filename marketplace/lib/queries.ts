import { and, asc, count, desc, eq, exists, gt, gte, ilike, inArray, isNotNull, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db, users, userRoles, freelancerProfiles, freelancerSkills, projectSkills, skills, projects, proposals, portfolioItems, attachments, categories } from "@/db";

export const PAGE = 12;
export const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

const activeUser = () => and(eq(users.status, "active"), isNull(users.deletedAt))!;
/** A freelancer appears publicly only with a verified email and a professional title. */
const listed = () => and(activeUser(), isNotNull(users.emailVerifiedAt), isNotNull(freelancerProfiles.title),
  exists(db.select().from(userRoles).where(and(eq(userRoles.userId, users.id), eq(userRoles.role, "freelancer")))))!;
const acceptingNow = () => and(eq(projects.status, "open"), isNull(projects.deletedAt), or(isNull(projects.proposalDeadline), gt(projects.proposalDeadline, new Date())))!;
export const isAccepting = (p: typeof projects.$inferSelect) => p.status === "open" && !p.deletedAt && (!p.proposalDeadline || p.proposalDeadline > new Date());

export const allCategories = () => db.select().from(categories).orderBy(asc(categories.sortOrder));

export const files = (entityType: string, entityId: string) => db.select().from(attachments)
  .where(and(eq(attachments.entityType, entityType), eq(attachments.entityId, entityId), isNull(attachments.deletedAt))).orderBy(asc(attachments.createdAt));

export async function skillNames(kind: "freelancer" | "project", ids: string[]) {
  const out = new Map<string, string[]>();
  if (!ids.length) return out;
  const t = kind === "freelancer" ? { table: freelancerSkills, owner: freelancerSkills.userId, skill: freelancerSkills.skillId } : { table: projectSkills, owner: projectSkills.projectId, skill: projectSkills.skillId };
  const rows = await db.select({ owner: t.owner, name: skills.name }).from(t.table).innerJoin(skills, eq(skills.id, t.skill)).where(inArray(t.owner, ids)).orderBy(asc(skills.name));
  for (const r of rows) out.set(r.owner, [...(out.get(r.owner) ?? []), r.name]);
  return out;
}

export async function publicFreelancer(id: string) {
  if (!isId(id)) return null;
  const [r] = await db.select({ user: users, profile: freelancerProfiles }).from(users).innerJoin(freelancerProfiles, eq(freelancerProfiles.userId, users.id)).where(and(eq(users.id, id), listed()));
  return r ?? null;
}

export async function searchFreelancers(f: { q: string; category: string; experience: string; currency: string; max: number; available: boolean; page: number }) {
  const w: SQL[] = [listed()];
  if (f.q) w.push(or(ilike(users.fullName, like(f.q)), ilike(freelancerProfiles.title, like(f.q)),
    exists(db.select().from(freelancerSkills).innerJoin(skills, eq(skills.id, freelancerSkills.skillId)).where(and(eq(freelancerSkills.userId, users.id), ilike(skills.name, like(f.q))))))!);
  if (isId(f.category)) w.push(eq(freelancerProfiles.categoryId, f.category));
  if (f.experience === "beginner" || f.experience === "intermediate" || f.experience === "expert") w.push(eq(freelancerProfiles.experience, f.experience));
  // A price filter only makes sense within one currency.
  if (f.max > 0 && (f.currency === "EGP" || f.currency === "USD")) w.push(eq(freelancerProfiles.currency, f.currency), lte(freelancerProfiles.hourlyRate, Math.round(f.max * 100)));
  if (f.available) w.push(eq(freelancerProfiles.available, true));
  const base = () => db.select({ user: users, profile: freelancerProfiles }).from(users).innerJoin(freelancerProfiles, eq(freelancerProfiles.userId, users.id));
  const rows = await base().where(and(...w)).orderBy(desc(freelancerProfiles.updatedAt), asc(users.id)).limit(PAGE).offset((f.page - 1) * PAGE);
  const [{ n }] = await db.select({ n: count() }).from(users).innerJoin(freelancerProfiles, eq(freelancerProfiles.userId, users.id)).where(and(...w));
  return { rows, total: n };
}

export async function searchProjects(f: { q: string; category: string; type: string; currency: string; min: number; page: number }) {
  const w: SQL[] = [acceptingNow(), activeUser()];
  if (f.q) w.push(or(ilike(projects.title, like(f.q)), ilike(projects.description, like(f.q)),
    exists(db.select().from(projectSkills).innerJoin(skills, eq(skills.id, projectSkills.skillId)).where(and(eq(projectSkills.projectId, projects.id), ilike(skills.name, like(f.q))))))!);
  if (isId(f.category)) w.push(eq(projects.categoryId, f.category));
  if (f.type === "fixed" || f.type === "hourly" || f.type === "milestone") w.push(eq(projects.paymentType, f.type));
  if (f.currency === "EGP" || f.currency === "USD") {
    w.push(eq(projects.currency, f.currency));
    if (f.min > 0) w.push(gte(sql`coalesce(${projects.budgetMax}, ${projects.budgetMin})`, Math.round(f.min * 100)));
  }
  const rows = await db.select({ project: projects }).from(projects).innerJoin(users, eq(users.id, projects.clientId)).where(and(...w)).orderBy(desc(projects.createdAt), asc(projects.id)).limit(PAGE).offset((f.page - 1) * PAGE);
  const [{ n }] = await db.select({ n: count() }).from(projects).innerJoin(users, eq(users.id, projects.clientId)).where(and(...w));
  return { rows: rows.map((r) => r.project), total: n };
}

/** Who may see a project: anyone while it accepts proposals; otherwise only its client and applicants. */
export async function visibleProject(id: string, viewerId?: string) {
  if (!isId(id)) return null;
  const [r] = await db.select({ project: projects, client: users }).from(projects).innerJoin(users, eq(users.id, projects.clientId)).where(and(eq(projects.id, id), isNull(projects.deletedAt)));
  if (!r || r.project.status === "removed") return null;
  if (r.project.clientId === viewerId) return r;
  if (r.client.status !== "active" || r.client.deletedAt || r.project.status === "draft") return null;
  if (isAccepting(r.project)) return r;
  if (!viewerId) return null;
  const [applied] = await db.select({ id: proposals.id }).from(proposals).where(and(eq(proposals.projectId, id), eq(proposals.freelancerId, viewerId))).limit(1);
  return applied ? r : null;
}

export async function canRead(a: typeof attachments.$inferSelect, viewerId?: string) {
  const [owner] = await db.select().from(users).where(eq(users.id, a.ownerId));
  if (viewerId === a.ownerId) return true;
  if (!owner || owner.status !== "active" || owner.deletedAt) return false;
  if (a.entityType === "avatar" || a.entityType === "cover") return true;
  if (a.entityType === "portfolio") {
    const [item] = await db.select().from(portfolioItems).where(and(eq(portfolioItems.id, a.entityId), isNull(portfolioItems.deletedAt), eq(portfolioItems.isPublic, true)));
    return !!item && !!(await publicFreelancer(item.userId));
  }
  if (!viewerId) return false;
  if (a.entityType === "project") return !!(await visibleProject(a.entityId, viewerId));
  if (a.entityType === "proposal") {
    const [r] = await db.select({ clientId: projects.clientId }).from(proposals).innerJoin(projects, eq(projects.id, proposals.projectId)).where(and(eq(proposals.id, a.entityId), sql`${proposals.status} <> 'withdrawn'`));
    return r?.clientId === viewerId;
  }
  return false;
}
