import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, projects, proposals } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { date, money } from "@/components/market";

export default async function MyProposals(props: Props) {
  const { locale, tr, p } = await page(props);
  const { user } = await requireUser(locale);
  const rows = await db.select({ x: proposals, title: projects.title, deleted: projects.deletedAt }).from(proposals).innerJoin(projects, eq(projects.id, proposals.projectId))
    .where(eq(proposals.freelancerId, user.id)).orderBy(desc(proposals.createdAt)).limit(100);
  return (
    <div className="wrap stack page slim">
      <h1>{tr("myProposals")}</h1>
      {!rows.length && <p className="card muted">{tr("noProposals")} <Link href={`${p}/projects`}>{tr("projects")}</Link></p>}
      {rows.map(({ x, title, deleted }) => <article className="card stack" key={x.id}>
        <h2 dir="auto">{deleted ? title : <Link href={`${p}/projects/${x.projectId}`}>{title}</Link>}</h2>
        <p><span className="tag">{tr(x.status as "submitted")}</span> {money(locale, x.price, x.currency)}, {x.deliveryDays} {tr("days")}</p>
        <p className="muted">{date(locale, x.createdAt)}</p>
      </article>)}
    </div>
  );
}
