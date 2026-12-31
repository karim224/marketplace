import { notFound } from "next/navigation";
import { isLocale, t } from "./i18n";
export type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function page(props: Props) {
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();
  return { locale, tr: t(locale), query: await props.searchParams, p: `/${locale}` };
}
