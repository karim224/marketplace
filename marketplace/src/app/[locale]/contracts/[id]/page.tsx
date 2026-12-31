import { notFound } from "next/navigation";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { db, contracts, milestones, tasks, conversations, conversationMembers, messages, users } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { isId } from "@/lib/queries";
import { addItem, advance, safety } from "@/lib/work";
import { ActionForm } from "@/components/form";
import { Field } from "@/components/ui";
import { Act, date, money } from "@/components/market";

export default async function Workspace(props: Props) {
  const { locale, tr } = await page(props);
  const { user } = await requireUser(locale);
  const { id } = (await props.params) as { locale: string; id: string };
  if (!isId(id)) notFound();
  const [c] = await db.select().from(contracts).where(and(eq(contracts.id, id), or(eq(contracts.clientId, user.id), eq(contracts.freelancerId, user.id))));
  if (!c) notFound();
  const client = c.clientId === user.id, open = c.status === "in_progress", base = { locale, contractId: id };
  const stages = await db.select().from(milestones).where(eq(milestones.contractId, id)).orderBy(asc(milestones.createdAt));
  const todo = await db.select().from(tasks).where(eq(tasks.contractId, id)).orderBy(asc(tasks.createdAt));
  const chat = (await db.select({ m: messages, name: users.fullName }).from(messages).innerJoin(conversations, eq(conversations.id, messages.conversationId)).innerJoin(users, eq(users.id, messages.senderId))
    .where(eq(conversations.contractId, id)).orderBy(desc(messages.createdAt)).limit(100)).reverse();
  const [mine] = await db.select({ blocked: conversationMembers.blocked }).from(conversationMembers).innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId)).where(and(eq(conversations.contractId, id), eq(conversationMembers.userId, user.id)));
  const hidden = (kind: string) => <><input type="hidden" name="contractId" value={id} /><input type="hidden" name="kind" value={kind} /></>;
  return (
    <div className="wrap stack page slim">
      <h1>{tr("contract")}</h1>
      <p><span className="tag">{tr(c.status as "completed")}</span> {money(locale, c.amount, c.currency)}{c.dueAt && <>, {tr("due")} {date(locale, c.dueAt)}</>}</p>
      <p className="muted">{tr("noPayments")}</p>

      <section className="card stack">
        <h2>{tr("milestones")}</h2>
        {stages.map((m) => <div className="row" key={m.id}>
          <span dir="auto">{m.title}</span> {money(locale, m.amount, c.currency)} <span className="tag">{tr(m.status as "completed")}</span>
          {open && !client && (m.status === "in_progress" || m.status === "revision_requested") && <Act action={advance} values={{ ...base, id: m.id, to: "submitted" }} label={tr("submitWork")} />}
          {open && client && m.status === "submitted" && <><Act action={advance} values={{ ...base, id: m.id, to: "completed" }} label={tr("approve")} className="btn" /><Act action={advance} values={{ ...base, id: m.id, to: "revision_requested" }} label={tr("askChanges")} /></>}
        </div>)}
        {open && client && <ActionForm action={addItem} locale={locale} submit={tr("addMilestone")} reset>{hidden("milestone")}<Field label={tr("titleLabel")} name="text" maxLength={160} required /><Field label={tr("amountLabel")} name="amount" type="number" min="0.01" step="0.01" required /></ActionForm>}
      </section>

      <section className="card stack">
        <h2>{tr("tasks")}</h2>
        {todo.map((x) => <div className="row" key={x.id}>
          <span dir="auto">{x.completedAt ? <s>{x.title}</s> : x.title}</span>
          {open && <Act action={advance} values={{ ...base, id: x.id, to: "toggle" }} label={tr(x.completedAt ? "reopen" : "markDone")} />}
        </div>)}
        {open && <ActionForm action={addItem} locale={locale} submit={tr("addTask")} reset>{hidden("task")}<Field label={tr("titleLabel")} name="text" maxLength={160} required /></ActionForm>}
      </section>

      <section className="card stack">
        <h2>{tr("messagesTitle")}</h2>
        {chat.map(({ m, name }) => <div key={m.id}><p className="muted">{name}, {date(locale, m.createdAt)}</p><p dir="auto" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</p></div>)}
        <ActionForm action={addItem} locale={locale} submit={tr("send")} reset>{hidden("message")}<label className="field"><span>{tr("messageLabel")}</span><textarea name="text" rows={3} maxLength={4000} required /></label></ActionForm>
        <div className="row">
          <Act action={safety} values={{ ...base, to: mine?.blocked ? "unblock" : "block" }} label={tr(mine?.blocked ? "unblock" : "block")} />
          <details><summary>{tr("report")}</summary><Act action={safety} values={{ ...base, to: "report" }} label={tr("confirm")} /></details>
        </div>
      </section>
      {open && <details><summary>{tr("cancelContract")}</summary><Act action={advance} values={{ ...base, to: "cancel" }} label={tr("confirm")} /></details>}
      {open && client && stages.some((m) => m.status === "completed") && stages.every((m) => m.status === "completed" || m.status === "cancelled") && <Act action={advance} values={{ ...base, to: "complete" }} label={tr("completeContract")} className="btn" />}
    </div>
  );
}
