import Link from "next/link";
import { redirect } from "next/navigation";
import { page, type Props } from "@/lib/page";
import { currentUser } from "@/lib/auth";
import { register } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Field, Select, Narrow } from "@/components/ui";
export default async function Register(props: Props) {
  const { locale, tr, query, p } = await page(props);
  if (await currentUser()) redirect(`${p}/dashboard`);
  const type = query.type === "client" || query.type === "freelancer" ? query.type : "both";
  return (
    <Narrow title={tr("register")}>
      <ActionForm action={register} locale={locale} submit={tr("register")}>
        <Field label={tr("fullName")} name="fullName" autoComplete="name" required minLength={2} />
        <Field label={tr("email")} name="email" type="email" autoComplete="email" required dir="ltr" />
        <Field label={tr("password")} name="password" type="password" autoComplete="new-password" required minLength={10} />
        <Field label={tr("confirm")} name="confirm" type="password" autoComplete="new-password" required />
        <Field label={tr("country")} name="country" defaultValue={locale === "ar" ? "مصر" : "Egypt"} required />
        <Field label={tr("phone")} name="phone" type="tel" dir="ltr" />
        <Select label={tr("accountType")} name="type" defaultValue={type} options={[["freelancer", tr("freelancer")], ["client", tr("client")], ["both", tr("both")]]} />
        <label className="row"><input type="checkbox" name="terms" required /> {tr("terms")}</label>
        <div className="row"><Link href={`${p}/terms`} target="_blank">{tr("termsLink")}</Link><Link href={`${p}/privacy`} target="_blank">{tr("privacy")}</Link></div>
      </ActionForm>
      <Link href={`${p}/login`}>{tr("login")}</Link>
    </Narrow>
  );
}
