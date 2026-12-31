import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db, freelancerProfiles, clientProfiles, freelancerSkills } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { resendVerification, switchRole } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import type { Key } from "@/lib/i18n";
export default async function Dashboard(props: Props) {
  const { locale, tr, p } = await page(props);
  const { user, roles } = await requireUser(locale);
  const role = user.activeRole, other = role === "client" ? "freelancer" : "client";
  let checks: [Key, unknown][];
  if (role === "freelancer") {
    const [f] = await db.select().from(freelancerProfiles).where(eq(freelancerProfiles.userId, user.id));
    const [s] = await db.select({ n: count() }).from(freelancerSkills).where(eq(freelancerSkills.userId, user.id));
    checks = [["title", f?.title], ["bio", f?.bio], ["category", f?.categoryId], ["experience", f?.experience], ["languages", f?.languages], ["rate", f?.hourlyRate], ["skills", s.n], ["verify", user.emailVerifiedAt]];
  } else {
    const [c] = await db.select().from(clientProfiles).where(eq(clientProfiles.userId, user.id));
    checks = [["industry", c?.industry], ["website", c?.website], ["verify", user.emailVerifiedAt], ...(c?.kind === "company" ? [["companyName", c.companyName] as [Key, unknown]] : [])];
  }
  const missing = checks.filter(([, v]) => !v), pct = Math.round(((checks.length - missing.length) / checks.length) * 100);
  return (
    <div className="wrap stack" style={{ paddingBlock: "2rem" }}>
      <div className="row justify-between">
        <h1>{user.fullName} · {tr(role === "client" ? "roleC" : "roleF")}</h1>
        <form action={switchRole}><input type="hidden" name="locale" value={locale} /><input type="hidden" name="role" value={other} />
          <button className="btn alt">{roles.includes(other) ? tr("switchTo") : tr("enable")}: {tr(other === "client" ? "roleC" : "roleF")}</button></form>
      </div>
      {!user.emailVerifiedAt && <div className="card"><p>{tr("unverified")}</p><ActionForm action={resendVerification} locale={locale} submit={tr("resend")} /></div>}
      <section className="card stack"><h2>{tr("completion")}: <span dir="ltr">{pct}%</span></h2>
        <progress value={pct} max={100} style={{ width: "100%", accentColor: "var(--blue)" }} aria-label={tr("completion")} />
        {missing.length > 0 && <p>{tr("missing")}: {missing.map(([k]) => tr(k)).join(locale === "ar" ? "، " : ", ")}</p>}
        <div><Link className="btn" href={`${p}/settings`}>{tr("settings")}</Link></div>
      </section>
      <nav className="grid-cards">
        {(role === "client" ? ([["my-projects", "myProjects"], ["contracts", "contracts"], ["notifications", "notifications"], ["projects/new", "postProject"], ["freelancers", "freelancers"]] as const) : ([["projects", "projects"], ["my-proposals", "myProposals"], ["contracts", "contracts"], ["notifications", "notifications"], ["portfolio", "portfolio"]] as const))
          .map(([href, k]) => <Link key={href} className="card" href={`${p}/${href}`}>{tr(k)}</Link>)}
        {role === "freelancer" && user.emailVerifiedAt && <Link className="card" href={`${p}/freelancers/${user.id}`}>{tr("publicProfile")}</Link>}
      </nav>
    </div>
  );
}
