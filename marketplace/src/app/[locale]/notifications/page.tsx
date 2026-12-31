import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, notifications } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { markRead } from "@/lib/work";
import { Act, date } from "@/components/market";
import type { Note } from "@/lib/notify";

export default async function Notifications(props: Props) {
  const { locale, tr, p } = await page(props);
  const { user } = await requireUser(locale);
  const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(50);
  return (
    <div className="wrap stack page slim">
      <h1>{tr("notifications")}</h1>
      {!rows.length && <p className="card muted">{tr("noNotifications")}</p>}
      {rows.some((n) => !n.readAt) && <Act action={markRead} values={{ locale }} label={tr("markRead")} />}
      {rows.map((n) => <Link className="card" key={n.id} href={p + (n.data as { href: string }).href}>
        {n.readAt ? tr(n.type as Note) : <strong>{tr(n.type as Note)}</strong>} <span className="muted">{date(locale, n.createdAt)}</span>
      </Link>)}
    </div>
  );
}
