import Link from "next/link";
import { desc, eq, or } from "drizzle-orm";
import { db, contracts, proposals, projects } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { money } from "@/components/market";

export default async function Contracts(props: Props) {
  const { locale, tr, p } = await page(props);
  const { user } = await requireUser(locale);
  const rows = await db.select({ c: contracts, title: projects.title }).from(contracts).innerJoin(proposals, eq(proposals.id, contracts.proposalId)).innerJoin(projects, eq(projects.id, proposals.projectId))
    .where(or(eq(contracts.clientId, user.id), eq(contracts.freelancerId, user.id))).orderBy(desc(contracts.createdAt)).limit(100);
  return (
    <div className="wrap stack page slim">
      <h1>{tr("contracts")}</h1>
      {!rows.length && <p className="card muted">{tr("noContracts")}</p>}
      {rows.map(({ c, title }) => <Link className="card stack" key={c.id} href={`${p}/contracts/${c.id}`}>
        <h2 dir="auto">{title}</h2>
        <p><span className="tag">{tr(c.status as "completed")}</span> {money(locale, c.amount, c.currency)}</p>
      </Link>)}
    </div>
  );
}
