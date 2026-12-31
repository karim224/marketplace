import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, categories, freelancerProfiles, clientProfiles, freelancerSkills, skills } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { saveAccount, saveClient, saveFreelancer } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Field, Select } from "@/components/ui";
import { Files } from "@/components/market";
export default async function Settings(props: Props) {
  const { locale, tr, p } = await page(props);
  const { user, roles } = await requireUser(locale);
  const cats = await db.select().from(categories).orderBy(asc(categories.sortOrder));
  const [f] = await db.select().from(freelancerProfiles).where(eq(freelancerProfiles.userId, user.id));
  const [c] = await db.select().from(clientProfiles).where(eq(clientProfiles.userId, user.id));
  const mine = await db.select({ name: skills.name }).from(freelancerSkills).innerJoin(skills, eq(skills.id, freelancerSkills.skillId)).where(eq(freelancerSkills.userId, user.id));
  const cur: [string, string][] = [["EGP", "EGP"], ["USD", "USD"]];
  return (
    <div className="wrap stack" style={{ paddingBlock: "2rem", maxWidth: "40rem" }}>
      <div className="row justify-between"><h1>{tr("settings")}</h1><Link href={`${p}/settings/security`}>{tr("security")}</Link></div>
      <section className="card stack"><h2>{tr("account")}</h2>
        <ActionForm action={saveAccount} locale={locale} submit={tr("save")}>
          <Field label={tr("fullName")} name="fullName" defaultValue={user.fullName} required />
          <Field label={tr("country")} name="country" defaultValue={user.country} required />
          <Field label={tr("phone")} name="phone" defaultValue={user.phone ?? ""} dir="ltr" />
        </ActionForm></section>
      <Files locale={locale} kind="avatar" entityId={user.id} />
      <Files locale={locale} kind="cover" entityId={user.id} />
      {roles.includes("freelancer") && f && <section className="card stack"><h2>{tr("fProfile")}</h2>
        <ActionForm action={saveFreelancer} locale={locale} submit={tr("save")}>
          <Field label={tr("title")} name="title" defaultValue={f.title ?? ""} maxLength={120} />
          <label className="field"><span>{tr("bio")}</span><textarea name="bio" rows={5} maxLength={3000} defaultValue={f.bio ?? ""} /></label>
          <Select label={tr("category")} name="categoryId" defaultValue={f.categoryId ?? ""} options={[["", "—"], ...cats.map((x): [string, string] => [x.id, locale === "ar" ? x.nameAr : x.nameEn])]} />
          <Field label={tr("skills")} name="skills" defaultValue={mine.map((s) => s.name).join(", ")} />
          <Select label={tr("experience")} name="experience" defaultValue={f.experience ?? ""} options={[["", "—"], ["beginner", tr("beginner")], ["intermediate", tr("intermediate")], ["expert", tr("expert")]]} />
          <Field label={tr("languages")} name="languages" defaultValue={f.languages ?? ""} />
          <Field label={tr("rate")} name="rate" type="number" step="0.01" min="0.01" defaultValue={f.hourlyRate ? f.hourlyRate / 100 : ""} dir="ltr" />
          <Select label={tr("currency")} name="currency" defaultValue={f.currency} options={cur} />
          <label className="row"><input type="checkbox" name="available" defaultChecked={f.available} /> {tr("available")}</label>
        </ActionForm></section>}
      {roles.includes("client") && c && <section className="card stack"><h2>{tr("cProfile")}</h2>
        <ActionForm action={saveClient} locale={locale} submit={tr("save")}>
          <Select label={tr("kind")} name="kind" defaultValue={c.kind} options={[["individual", tr("individual")], ["company", tr("company")]]} />
          <Field label={tr("companyName")} name="companyName" defaultValue={c.companyName ?? ""} />
          <Field label={tr("industry")} name="industry" defaultValue={c.industry ?? ""} />
          <Field label={tr("website")} name="website" type="url" placeholder="https://" defaultValue={c.website ?? ""} dir="ltr" />
          <Select label={tr("currency")} name="currency" defaultValue={c.currency} options={cur} />
        </ActionForm></section>}
    </div>
  );
}
