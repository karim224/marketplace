import Link from "next/link";
import { and, count, desc, eq, isNull, ne } from "drizzle-orm";
import { db, projects, proposals } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";

export default async function MyProjects(props: Props) {
  const { locale, tr, p } = await page(props);
  const { user } = await requireUser(locale);
  const rows = await db.select({ x: projects, n: count(proposals.id) }).from(projects)
    .leftJoin(proposals, and(eq(proposals.projectId, projects.id), ne(proposals.status, "withdrawn")))
    .where(and(eq(projects.clientId, user.id), isNull(projects.deletedAt))).groupBy(projects.id).orderBy(desc(projects.createdAt)).limit(100);
  return (
    <div className="wrap stack page slim">
      <div className="row justify-between"><h1>{tr("myProjects")}</h1><Link className="btn" href={`${p}/projects/new`}>{tr("postProject")}</Link></div>
      {!rows.length && <p className="card muted">{tr("noMine")}</p>}
      {rows.map(({ x, n }) => <article className="card stack" key={x.id}>
        <h2 dir="auto"><Link href={`${p}/projects/${x.id}`}>{x.title}</Link></h2>
        <p><span className="tag">{tr(x.status === "removed" ? "closed" : x.status)}</span> {tr("proposals")}: {n}</p>
      </article>)}
    </div>
  );
}
