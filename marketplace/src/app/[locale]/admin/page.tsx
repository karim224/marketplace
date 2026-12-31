import { count, desc, eq, ilike, or } from "drizzle-orm";
import { db, users, projects, contracts, reports, auditLogs } from "@/db";
import { page, type Props } from "@/lib/page";
import { moderate, requireAdmin } from "@/lib/admin";
import { Act, date } from "@/components/market";

export default async function Admin(props: Props) {
  await requireAdmin();
  const { locale, tr } = await page(props);
  const q = String(((await (props as unknown as { searchParams: Promise<{ q?: string }> }).searchParams) ?? {}).q ?? "").slice(0, 100);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const stats = [
    ["users", (await db.select({ n: count() }).from(users))[0].n],
    ["projects", (await db.select({ n: count() }).from(projects))[0].n],
    ["contracts", (await db.select({ n: count() }).from(contracts))[0].n],
  ] as const;
  const open = await db.select().from(reports).where(eq(reports.status, "open")).orderBy(desc(reports.createdAt)).limit(50);
  const people = await db.select({ id: users.id, name: users.fullName, email: users.email, status: users.status }).from(users).where(q ? or(ilike(users.email, like), ilike(users.fullName, like)) : undefined).orderBy(desc(users.createdAt)).limit(25);
  const log = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(20);
  return (
    <div className="wrap stack page">
      <h1>{tr("admin")}</h1>
      <div className="row">{stats.map(([k, n]) => <p className="card" key={k}>{tr(k)}: <strong>{n}</strong></p>)}</div>
      <section className="card stack">
        <h2>{tr("openReports")}</h2>
        {!open.length && <p className="muted">{tr("nothingHere")}</p>}
        {open.map((r) => <div className="row" key={r.id}><span dir="auto">{r.reason} ({r.entityType} <bdi>{r.entityId}</bdi>)</span><Act action={moderate} values={{ id: r.id, to: "resolve" }} label={tr("resolve")} /></div>)}
      </section>
      <section className="card stack">
        <h2>{tr("users")}</h2>
        <form className="row"><input name="q" defaultValue={q} aria-label={tr("searchUsers")} placeholder={tr("searchUsers")} /><button className="btn">{tr("searchUsers")}</button></form>
        {people.map((u) => <div className="row" key={u.id}><span><bdi>{u.name}</bdi>, <bdi>{u.email}</bdi> <bdi className="muted">{u.id}</bdi></span><span className="tag">{u.status}</span>
          {u.status !== "banned" && <Act action={moderate} values={{ id: u.id, to: u.status === "active" ? "suspend" : "restore" }} label={tr(u.status === "active" ? "suspend" : "restore")} />}</div>)}
      </section>
      <section className="card stack">
        <h2>{tr("auditLog")}</h2>
        {log.map((l) => <p key={l.id}><bdi>{l.action}</bdi> <bdi className="muted">{l.entityId}</bdi> {date(locale, l.createdAt)}</p>)}
      </section>
    </div>
  );
}
