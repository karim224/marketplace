import Link from "next/link";
import { page, type Props } from "@/lib/page";
import { verifyEmail } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Narrow } from "@/components/ui";
export default async function Verify(props: Props) {
  const { locale, tr, query, p } = await page(props);
  return (
    <Narrow title={tr("verify")}>
      <ActionForm action={verifyEmail} locale={locale} submit={tr("verify")}><input type="hidden" name="token" value={typeof query.token === "string" ? query.token : ""} /></ActionForm>
      <Link href={`${p}/dashboard`}>{tr("dashboard")}</Link>
    </Narrow>
  );
}
