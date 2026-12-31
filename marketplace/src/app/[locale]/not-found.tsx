import { headers } from "next/headers";
import { isLocale, t } from "@/lib/i18n";
export default async function NotFound() {
  const l = (await headers()).get("x-locale");
  return <div className="narrow card">{t(isLocale(l) ? l : "en")("notFound")}</div>;
}
