"use server";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, users, userRoles, sessions, reports, auditLogs } from "@/db";
import { currentUser } from "./auth";
import { isId } from "./queries";

export async function requireAdmin() {
  const me = await currentUser();
  if (!me || !me.roles.includes("super_admin")) notFound();
  return me;
}

export async function moderate(f: FormData) {
  const { user } = await requireAdmin();
  const id = String(f.get("id")), to = String(f.get("to"));
  if (!isId(id)) return;
  await db.transaction(async (tx) => {
    if (to === "resolve") {
      const done = await tx.update(reports).set({ status: "resolved" }).where(and(eq(reports.id, id), eq(reports.status, "open"))).returning();
      if (done.length) await tx.insert(auditLogs).values({ actorId: user.id, action: "report.resolve", entityType: "report", entityId: id });
    } else if (to === "suspend" || to === "restore") {
      const [admin] = await tx.select().from(userRoles).where(and(eq(userRoles.userId, id), eq(userRoles.role, "super_admin")));
      if (admin) return;
      const done = await tx.update(users).set({ status: to === "suspend" ? "suspended" : "active" }).where(and(eq(users.id, id), eq(users.status, to === "suspend" ? "active" : "suspended"))).returning();
      if (!done.length) return;
      if (to === "suspend") await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx.insert(auditLogs).values({ actorId: user.id, action: `user.${to}`, entityType: "user", entityId: id });
    }
  });
  revalidatePath("/", "layout");
}
