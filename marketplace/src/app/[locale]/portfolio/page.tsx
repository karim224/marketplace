import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, portfolioItems } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { switchRole } from "@/lib/actions";
import { Act } from "@/components/market";
import { WorkForm } from "./form";

export default async function Portfolio(props: Props) {
  const { locale, tr, p } = await page(props);
  const { user, roles } = await requireUser(locale);
  if (!roles.includes("freelancer")) return <div className="wrap stack page slim"><h1>{tr("portfolio")}</h1><Act action={switchRole} values={{ locale, role: "freelancer" }} label={`${tr("enable")}: ${tr("roleF")}`} /></div>;
  const rows = await db.select().from(portfolioItems).where(and(eq(portfolioItems.userId, user.id), isNull(portfolioItems.deletedAt))).orderBy(desc(portfolioItems.createdAt));
  return (
    <div className="wrap stack page slim">
      <h1>{tr("portfolio")}</h1>
      <p className="muted">{tr("needListing")}</p>
      {!rows.length && <p className="card muted">{tr("noWork")}</p>}
      {rows.map((w) => <article className="card row justify-between" key={w.id}><h2 dir="auto"><Link href={`${p}/portfolio/${w.id}`}>{w.title}</Link></h2>{!w.isPublic && <span className="tag">{tr("hidden")}</span>}</article>)}
      <section className="card stack"><h2>{tr("addWork")}</h2><WorkForm locale={locale} /></section>
    </div>
  );
}
