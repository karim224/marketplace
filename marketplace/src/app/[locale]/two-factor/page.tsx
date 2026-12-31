import { redirect } from "next/navigation";
import { page, type Props } from "@/lib/page";
import { getSession } from "@/lib/auth";
import { verifyTwoFactor } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Field, Narrow } from "@/components/ui";
export default async function TwoFactor(props: Props) {
  const { locale, tr, p } = await page(props);
  if (!(await getSession())?.session.mfaPending) redirect(`${p}/login`);
  return <Narrow title={tr("twoFactor")}><ActionForm action={verifyTwoFactor} locale={locale} submit={tr("confirmCode")}><Field label={tr("code")} name="code" autoComplete="one-time-code" required dir="ltr" /></ActionForm></Narrow>;
}
