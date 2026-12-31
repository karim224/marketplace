"use client";
import { useParams } from "next/navigation";
import { isLocale, t } from "@/lib/i18n";
export default function Error({ reset }: { reset: () => void }) {
  const { locale } = useParams(), tr = t(isLocale(locale) ? locale : "en");
  return <div className="narrow card stack" role="alert"><p>{tr("error")}</p><button className="btn" onClick={reset}>{tr("retry")}</button></div>;
}
