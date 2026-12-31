import { t, type Locale } from "@/lib/i18n";
import { allCategories } from "@/lib/queries";
import { savePortfolio } from "@/lib/market";
import type { portfolioItems } from "@/db";
import { ActionForm } from "@/components/form";
import { Field, Select } from "@/components/ui";
import { Hidden } from "@/components/market";

export async function WorkForm({ locale, item }: { locale: Locale; item?: typeof portfolioItems.$inferSelect }) {
  const tr = t(locale), cats = await allCategories();
  return (
    <ActionForm action={savePortfolio} locale={locale} submit={tr(item ? "save" : "addWork")}>
      <Hidden values={{ id: item?.id ?? "" }} />
      <Field label={tr("workTitle")} name="title" defaultValue={item?.title} minLength={3} maxLength={120} required />
      <label className="field"><span>{tr("description")}</span><textarea name="description" rows={4} maxLength={3000} defaultValue={item?.description ?? ""} /></label>
      <Select label={tr("category")} name="categoryId" defaultValue={item?.categoryId ?? ""} options={[["", "—"], ...cats.map((c): [string, string] => [c.id, locale === "ar" ? c.nameAr : c.nameEn])]} />
      <Field label={tr("tools")} name="tools" maxLength={200} defaultValue={item?.tools ?? ""} />
      <Field label={tr("link")} name="url" type="url" placeholder="https://" dir="ltr" defaultValue={item?.url ?? ""} />
      <Field label={tr("completedOn")} name="completed" type="date" defaultValue={item?.completedAt?.toISOString().slice(0, 10) ?? ""} />
      <label className="row"><input type="checkbox" name="isPublic" defaultChecked={item?.isPublic ?? true} /> {tr("isPublic")}</label>
    </ActionForm>
  );
}
