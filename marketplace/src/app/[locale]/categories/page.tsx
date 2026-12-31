import { asc, ilike, or } from "drizzle-orm";
import { db, categories } from "@/db";
import { page, type Props } from "@/lib/page";
export default async function Categories(props: Props) {
  const { locale, tr, query, p } = await page(props);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 60) : "";
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db.select().from(categories).where(q ? or(ilike(categories.nameEn, like), ilike(categories.nameAr, like)) : undefined).orderBy(asc(categories.sortOrder));
  return (
    <div className="wrap stack" style={{ paddingBlock: "2rem" }}>
      <h1>{tr("categories")}</h1>
      <form className="search" style={{ marginInline: 0 }} action={`${p}/categories`}><input name="q" defaultValue={q} aria-label={tr("search")} placeholder={tr("searchPh")} /><button className="btn">{tr("search")}</button></form>
      {rows.length ? <div className="grid-cards">{rows.map((c) => <div className="card" key={c.id}>{locale === "ar" ? c.nameAr : c.nameEn}</div>)}</div> : <p className="card muted">{tr("none")}</p>}
    </div>
  );
}
