import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, gt, isNotNull, isNull, or } from "drizzle-orm";
import { db, users, clientProfiles, projects } from "@/db";
import { page, type Props } from "@/lib/page";
import { isId } from "@/lib/queries";
import { budget, date, Picture } from "@/components/market";

export default async function Client(props: Props) {
  const { locale, tr, p } = await page(props);
  const { id } = (await props.params) as { locale: string; id: string };
  if (!isId(id)) notFound();
  const [r] = await db.select({ user: users, profile: clientProfiles }).from(users).innerJoin(clientProfiles, eq(clientProfiles.userId, users.id))
    .where(and(eq(users.id, id), eq(users.status, "active"), isNull(users.deletedAt), isNotNull(users.emailVerifiedAt)));
  if (!r) notFound();
  const { user, profile } = r;
  const rows = await db.select().from(projects).where(and(eq(projects.clientId, id), eq(projects.status, "open"), isNull(projects.deletedAt), or(isNull(projects.proposalDeadline), gt(projects.proposalDeadline, new Date())))).orderBy(desc(projects.createdAt)).limit(50);
  return (
    <div className="wrap stack page slim">
      <Picture kind="cover" userId={id} className="banner" />
      <div className="row"><Picture kind="avatar" userId={id} className="avatar" /><h1><bdi>{profile.kind === "company" && profile.companyName ? profile.companyName : user.fullName}</bdi></h1></div>
      <section className="card stack">
        <p className="muted"><bdi>{user.country}</bdi>. {tr("memberSince")} {date(locale, user.createdAt)}</p>
        {profile.industry && <p><strong>{tr("industry")}:</strong> <bdi>{profile.industry}</bdi></p>}
        {profile.website && <p><a href={profile.website} rel="noopener noreferrer nofollow ugc" target="_blank" dir="ltr">{profile.website}</a></p>}
      </section>
      <h2>{tr("projects")} ({rows.length})</h2>
      {rows.map((x) => <article className="card" key={x.id}><h3 dir="auto"><Link href={`${p}/projects/${x.id}`}>{x.title}</Link></h3><p className="muted">{budget(locale, x)}</p></article>)}
    </div>
  );
}
