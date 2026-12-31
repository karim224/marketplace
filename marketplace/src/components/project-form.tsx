import { t, type Locale } from "@/lib/i18n";
import { allCategories } from "@/lib/queries";
import { saveProject } from "@/lib/market";
import type { projects } from "@/db";
import { ActionForm } from "./form";
import { Field, Select } from "./ui";
import { Hidden } from "./market";

export async function ProjectForm({ locale, project, skills = [] }: { locale: Locale; project?: typeof projects.$inferSelect; skills?: string[] }) {
  const tr = t(locale), cats = await allCategories(), p = project;
  return (
    <ActionForm action={saveProject} locale={locale} submit={tr("saveDraft")}>
      <Hidden values={{ id: p?.id ?? "" }} />
      <Field label={tr("projTitle")} name="title" defaultValue={p?.title} minLength={10} maxLength={120} required />
      <label className="field"><span>{tr("description")}</span><textarea name="description" rows={8} minLength={30} maxLength={8000} required defaultValue={p?.description} /></label>
      <Select label={tr("category")} name="categoryId" required defaultValue={p?.categoryId ?? ""} options={[["", "—"], ...cats.map((c): [string, string] => [c.id, locale === "ar" ? c.nameAr : c.nameEn])]} />
      <Field label={tr("skills")} name="skills" defaultValue={skills.join(", ")} />
      <Select label={tr("payType")} name="paymentType" defaultValue={p?.paymentType ?? "fixed"} options={[["fixed", tr("fixed")], ["hourly", tr("hourly")], ["milestone", tr("milestone")]]} />
      <Select label={tr("currency")} name="currency" defaultValue={p?.currency ?? "EGP"} options={[["EGP", "EGP"], ["USD", "USD"]]} />
      <Field label={tr("budgetMin")} name="budgetMin" type="number" step="0.01" min="0.01" dir="ltr" defaultValue={p?.budgetMin ? p.budgetMin / 100 : ""} />
      <Field label={tr("budgetMax")} name="budgetMax" type="number" step="0.01" min="0.01" dir="ltr" defaultValue={p?.budgetMax ? p.budgetMax / 100 : ""} />
      <label className="row"><input type="checkbox" name="negotiable" defaultChecked={p?.negotiable} /> {tr("negotiable")}</label>
      <Field label={tr("duration")} name="duration" maxLength={80} defaultValue={p?.duration ?? ""} />
      <Select label={tr("experience")} name="experience" defaultValue={p?.experience ?? ""} options={[["", tr("any")], ["beginner", tr("beginner")], ["intermediate", tr("intermediate")], ["expert", tr("expert")]]} />
      <Field label={tr("needed")} name="needed" type="number" min={1} max={20} required defaultValue={p?.freelancersNeeded ?? 1} />
      <Field label={tr("deadline")} name="deadline" type="date" defaultValue={p?.proposalDeadline?.toISOString().slice(0, 10) ?? ""} />
    </ActionForm>
  );
}
