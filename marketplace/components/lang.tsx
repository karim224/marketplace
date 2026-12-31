"use client";
import { usePathname } from "next/navigation";
// A full page load so <html lang/dir> are rebuilt.
export function LangSwitch({ to, label }: { to: "en" | "ar"; label: string }) {
  const path = usePathname().replace(/^\/(en|ar)/, `/${to}`);
  return <a href={path} lang={to}>{label}</a>;
}
