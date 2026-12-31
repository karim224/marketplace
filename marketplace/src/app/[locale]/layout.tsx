import "@fontsource-variable/inter";
import "@fontsource-variable/cairo";
import "../globals.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isLocale, t } from "@/lib/i18n";
import { currentUser } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { ThemeToggle } from "@/components/theme";
import { LangSwitch } from "@/components/lang";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: { default: t(locale)("brand"), template: `%s · ${t(locale)("brand")}` }, description: t(locale)("heroSub") };
}
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const tr = t(locale), s = await currentUser(), p = `/${locale}`;
  const links = (["projects", "freelancers", "categories", "how-it-works"] as const).map((h) => <Link key={h} href={`${p}/${h}`}>{tr(h === "how-it-works" ? "how" : h)}</Link>);
  const account = s ? (<>
    <Link href={`${p}/dashboard`}>{tr("dashboard")}</Link><Link href={`${p}/settings`}>{tr("settings")}</Link>
    <form action={logout}><input type="hidden" name="locale" value={locale} /><button className="link">{tr("logout")}</button></form>
  </>) : (<><Link href={`${p}/login`}>{tr("login")}</Link><Link href={`${p}/register`} className="btn">{tr("register")}</Link></>);
  const prefs = <><LangSwitch to={locale === "en" ? "ar" : "en"} label={tr("other")} /><ThemeToggle label={tr("theme")} /></>;
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}` }} /></head>
      <body className={s ? "signed-in" : ""}>
        <header className="top"><div className="wrap row justify-between" style={{ paddingBlock: ".6rem" }}>
          <Link href={p} style={{ fontWeight: 800, textDecoration: "none", color: "var(--text)" }}>{tr("brand")}</Link>
          <nav className="desktop row">{links}</nav>
          <nav className="desktop row">{prefs}{account}</nav>
          <details className="menu"><summary>☰ {tr("menu")}</summary><div>{links}{account}{prefs}</div></details>
        </div></header>
        <main>{children}</main>
        <footer className="wrap foot row" style={{ paddingBlock: "2rem" }}>
          <Link href={`${p}/terms`}>{tr("termsLink")}</Link><Link href={`${p}/privacy`}>{tr("privacy")}</Link><Link href={`${p}/pricing`}>{tr("pricing")}</Link><Link href={`${p}/help`}>{tr("help")}</Link>
          <span className="muted">© {new Date().getFullYear()} {tr("brand")}</span>
        </footer>
        {s && <nav className="bottom"><Link href={`${p}/projects`}>{tr("projects")}</Link><Link href={`${p}/dashboard`}>{tr("dashboard")}</Link><Link href={`${p}/settings`}>{tr("settings")}</Link></nav>}
      </body>
    </html>
  );
}
