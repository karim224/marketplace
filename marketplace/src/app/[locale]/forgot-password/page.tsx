import { page, type Props } from "@/lib/page";
import { forgotPassword } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Field, Narrow } from "@/components/ui";
export default async function Forgot(props: Props) {
  const { locale, tr } = await page(props);
  return <Narrow title={tr("forgot")}><ActionForm action={forgotPassword} locale={locale} submit={tr("sendReset")}><Field label={tr("email")} name="email" type="email" required dir="ltr" /></ActionForm></Narrow>;
}
