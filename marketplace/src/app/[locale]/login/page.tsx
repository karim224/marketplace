import Link from "next/link";
import { redirect } from "next/navigation";
import { page, type Props } from "@/lib/page";
import { currentUser } from "@/lib/auth";
import { login } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Field, Narrow } from "@/components/ui";
export default async function Login(props: Props) {
  const { locale, tr, p } = await page(props);
  if (await currentUser()) redirect(`${p}/dashboard`);
  return (
    <Narrow title={tr("login")}>
      <ActionForm action={login} locale={locale} submit={tr("login")}>
        <Field label={tr("email")} name="email" type="email" autoComplete="email" required dir="ltr" />
        <Field label={tr("currentPw")} name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <div className="row justify-between"><Link href={`${p}/forgot-password`}>{tr("forgot")}</Link><Link href={`${p}/register`}>{tr("register")}</Link></div>
    </Narrow>
  );
}
