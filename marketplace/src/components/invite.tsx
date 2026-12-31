import { and, eq, isNull } from "drizzle-orm";
import { db, projects } from "@/db";
import { currentUser } from "@/lib/auth";
import { invite } from "@/lib/work";
import { t, type Locale } from "@/lib/i18n";
import { ActionForm } from "./form";
import { Select } from "./ui";

export async function Invite({ locale, freelancerId }: { locale: Locale; freelancerId: string }) {
  const me = await currentUser();
  if (!me || me.user.id === freelancerId || !me.roles.includes("client")) return null;
  const open = await db.select({ id: projects.id, title: projects.title }).from(projects).where(and(eq(projects.clientId, me.user.id), eq(projects.status, "open"), isNull(projects.deletedAt)));
  if (!open.length) return null;
  const tr = t(locale);
  return <div className="card stack"><ActionForm action={invite} locale={locale} submit={tr("invite")}><input type="hidden" name="freelancerId" value={freelancerId} /><Select label={tr("project")} name="projectId" options={open.map((x) => [x.id, x.title])} /></ActionForm></div>;
}
