import Link from "next/link";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { db, categories, userRoles, users } from "@/db";
import { page, type Props } from "@/lib/page";

export default async function Home(props: Props) {
  const { locale, tr, p } = await page(props);
  const cats = await db.select().from(categories).orderBy(asc(categories.sortOrder));
  const rows = await db.select({ role: userRoles.role, n: count() }).from(userRoles).innerJoin(users, eq(users.id, userRoles.userId))
    .where(and(eq(users.status, "active"), isNull(users.deletedAt))).groupBy(userRoles.role);
  const n = (r: string) => rows.find((x) => x.role === r)?.n ?? 0;
  return (<>
    <section className="hero"><div className="wrap">
      <h1>{tr("heroTitle")}</h1><p>{tr("heroSub")}</p>
      <form className="search" action={`${p}/categories`}><input name="q" aria-label={tr("search")} placeholder={tr("searchPh")} /><button className="btn">{tr("search")}</button></form>
      <div className="row justify-center"><Link className="btn" href={`${p}/register?type=client`}>{tr("findTalent")}</Link><Link className="btn alt" href={`${p}/register?type=freelancer`}>{tr("startFreelance")}</Link></div>
    </div></section>
    <div className="wrap stack" style={{ paddingBlock: "2rem", gap: "2rem" }}>
      <p className="card">{tr("early")}</p>
      <section className="grid-cards">{([["statF", n("freelancer")], ["statC", n("client")], ["statCat", cats.length]] as const).map(([k, v]) => <div className="card" key={k}><strong style={{ fontSize: "2rem" }}>{v.toLocaleString(locale === "ar" ? "ar-EG" : "en")}</strong><div className="muted">{tr(k)}</div></div>)}</section>
      <section className="stack"><h2>{tr("popular")}</h2>
        <div className="grid-cards">{cats.slice(0, 8).map((c) => <Link key={c.id} className="card" href={`${p}/categories?q=${encodeURIComponent(locale === "ar" ? c.nameAr : c.nameEn)}`}>{locale === "ar" ? c.nameAr : c.nameEn}</Link>)}</div>
        <Link href={`${p}/categories`}>{tr("all")}</Link>
      </section>
      <section className="stack"><h2>{tr("how")}</h2><div className="grid-cards">{([1, 2, 3] as const).map((i) => <div className="card" key={i}><h2>{tr(`step${i}`)}</h2><p className="muted">{tr(`step${i}d`)}</p></div>)}</div></section>
      <section className="card row justify-between"><h2>{tr("cta")}</h2><Link className="btn" href={`${p}/register`}>{tr("register")}</Link></section>
    </div>
  </>);
}
