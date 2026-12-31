import Link from "next/link";
import { page, type Props } from "@/lib/page";
import { allCategories, PAGE, searchProjects, skillNames } from "@/lib/queries";
import { budget, Pager, Tags } from "@/components/market";
import { Field, Select } from "@/components/ui";

export default async function Projects(props: Props) {
  const { locale, tr, query, p } = await page(props);
  const s = (k: string) => (typeof query[k] === "string" ? (query[k] as string).trim().slice(0, 60) : "");
  const f = { q: s("q"), category: s("category"), type: s("type"), currency: s("currency"), min: s("min") };
  const n = Math.min(Math.max(Math.trunc(Number(s("page"))) || 1, 1), 1000);
  const [cats, { rows, total }] = await Promise.all([allCategories(), searchProjects({ ...f, min: Number(f.min) || 0, page: n })]);
  const skills = await skillNames("project", rows.map((r) => r.id));
  return (
    <div className="wrap stack page">
      <h1>{tr("projects")}</h1>
      <form className="card stack" action={`${p}/projects`}>
        <div className="grid-cards">
          <Field label={tr("keyword")} name="q" defaultValue={f.q} />
          <Select label={tr("category")} name="category" defaultValue={f.category} options={[["", tr("any")], ...cats.map((c): [string, string] => [c.id, locale === "ar" ? c.nameAr : c.nameEn])]} />
          <Select label={tr("payType")} name="type" defaultValue={f.type} options={[["", tr("any")], ["fixed", tr("fixed")], ["hourly", tr("hourly")], ["milestone", tr("milestone")]]} />
          <Select label={tr("currency")} name="currency" defaultValue={f.currency} options={[["", tr("any")], ["EGP", "EGP"], ["USD", "USD"]]} />
          <Field label={tr("minBudget")} name="min" type="number" min="0" dir="ltr" defaultValue={f.min} />
        </div>
        <p className="muted">{tr("curHint")}</p>
        <div><button className="btn">{tr("filter")}</button></div>
      </form>
      <p className="muted">{total.toLocaleString(locale === "ar" ? "ar-EG" : "en")} {tr("results")}</p>
      {!rows.length && <p className="card muted">{tr("noResults")}</p>}
      {rows.map((r) => <article className="card stack" key={r.id}>
        <h2 dir="auto"><Link href={`${p}/projects/${r.id}`}>{r.title}</Link></h2>
        <p className="muted">{tr(r.paymentType)}: {budget(locale, r)}</p>
        <p dir="auto" className="prewrap">{r.description.slice(0, 180)}{r.description.length > 180 && "…"}</p>
        <Tags items={skills.get(r.id)} />
      </article>)}
      <Pager locale={locale} path={`${p}/projects`} query={f} page={n} total={total} size={PAGE} />
    </div>
  );
}
