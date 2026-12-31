import Link from "next/link";
import { page, type Props } from "@/lib/page";
import { resetPassword } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Field, Narrow } from "@/components/ui";
export default async function Reset(props: Props) {
  const { locale, tr, query, p } = await page(props);
  return (
    <Narrow title={tr("reset")}>
      <ActionForm action={resetPassword} locale={locale} submit={tr("reset")}>
        <input type="hidden" name="token" value={typeof query.token === "string" ? query.token : ""} />
        <Field label={tr("newPw")} name="password" type="password" autoComplete="new-password" required minLength={10} />
        <Field label={tr("confirm")} name="confirm" type="password" autoComplete="new-password" required />
      </ActionForm>
      <Link href={`${p}/login`}>{tr("login")}</Link>
    </Narrow>
  );
}
