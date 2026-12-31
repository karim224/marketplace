import Link from "next/link";
import { page, type Props } from "@/lib/page";
import { allCategories, PAGE, searchFreelancers, skillNames } from "@/lib/queries";
import { money, Pager, Picture, Tags } from "@/components/market";
import { Field, Select } from "@/components/ui";

export default async function Freelancers(props: Props) {
  const { locale, tr, query, p } = await page(props);
  const s = (k: string) => (typeof query[k] === "string" ? (query[k] as string).trim().slice(0, 60) : "");
  const f = { q: s("q"), category: s("category"), experience: s("experience"), currency: s("currency"), max: s("max"), available: s("available") };
  const n = Math.min(Math.max(Math.trunc(Number(s("page"))) || 1, 1), 1000);
  const [cats, { rows, total }] = await Promise.all([allCategories(), searchFreelancers({ ...f, max: Number(f.max) || 0, available: f.available === "on", page: n })]);
  const skills = await skillNames("freelancer", rows.map((r) => r.user.id));
  return (
    <div className="wrap stack page">
      <h1>{tr("freelancers")}</h1>
      <form className="card stack" action={`${p}/freelancers`}>
        <div className="grid-cards">
          <Field label={tr("keyword")} name="q" defaultValue={f.q} />
          <Select label={tr("category")} name="category" defaultValue={f.category} options={[["", tr("any")], ...cats.map((c): [string, string] => [c.id, locale === "ar" ? c.nameAr : c.nameEn])]} />
          <Select label={tr("experience")} name="experience" defaultValue={f.experience} options={[["", tr("any")], ["beginner", tr("beginner")], ["intermediate", tr("intermediate")], ["expert", tr("expert")]]} />
          <Select label={tr("currency")} name="currency" defaultValue={f.currency} options={[["", tr("any")], ["EGP", "EGP"], ["USD", "USD"]]} />
          <Field label={tr("maxRate")} name="max" type="number" min="0" dir="ltr" defaultValue={f.max} />
        </div>
        <label className="row"><input type="checkbox" name="available" defaultChecked={f.available === "on"} /> {tr("available")}</label>
        <p className="muted">{tr("curHint")}</p>
        <div><button className="btn">{tr("filter")}</button></div>
      </form>
      <p className="muted">{total.toLocaleString(locale === "ar" ? "ar-EG" : "en")} {tr("results")}</p>
      {!rows.length && <p className="card muted">{tr("noResults")}</p>}
      <div className="grid-cards">{rows.map(({ user, profile }) => <article className="card stack" key={user.id}>
        <div className="row"><Picture kind="avatar" userId={user.id} className="avatar" /><div><h2><Link href={`${p}/freelancers/${user.id}`}><bdi>{user.fullName}</bdi></Link></h2><p className="muted" dir="auto">{profile.title}</p></div></div>
        {profile.hourlyRate !== null && <p>{tr("rate")}: {money(locale, profile.hourlyRate, profile.currency)}</p>}
        <Tags items={skills.get(user.id)?.slice(0, 6)} />
      </article>)}</div>
      <Pager locale={locale} path={`${p}/freelancers`} query={f} page={n} total={total} size={PAGE} />
    </div>
  );
}
