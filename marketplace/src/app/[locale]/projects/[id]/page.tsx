import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { db, proposals, users, freelancerProfiles, categories } from "@/db";
import { page, type Props } from "@/lib/page";
import { currentUser } from "@/lib/auth";
import { isAccepting, skillNames, visibleProject } from "@/lib/queries";
import { reviewProposal, saveProposal, setProjectStatus, withdrawProposal } from "@/lib/market";
import { hire } from "@/lib/work";
import { ActionForm } from "@/components/form";
import { Field } from "@/components/ui";
import { Act, budget, date, Files, Hidden, money, Picture, Tags } from "@/components/market";

export default async function Project(props: Props) {
  const { locale, tr, p } = await page(props);
  const { id } = (await props.params) as { locale: string; id: string };
  const s = await currentUser();
  const r = await visibleProject(id, s?.user.id);
  if (!r) notFound();
  const { project, client } = r, owner = s?.user.id === project.clientId, open = isAccepting(project);
  const [cat] = await db.select().from(categories).where(eq(categories.id, project.categoryId));
  return (
    <div className="wrap stack page slim">
      <h1 dir="auto">{project.title}</h1>
      <p className="muted">{locale === "ar" ? cat.nameAr : cat.nameEn}. <Link href={`${p}/clients/${client.id}`}><bdi>{client.fullName}</bdi></Link></p>
      {owner && <div className="row">
        <span className="tag">{tr(project.status === "removed" ? "closed" : project.status)}</span>
        {(project.status === "draft" || project.status === "open") && <Link className="btn alt" href={`${p}/projects/${id}/edit`}>{tr("editProject")}</Link>}
        {project.status !== "open" && <Act action={setProjectStatus} values={{ locale, id, to: "open" }} label={tr(project.status === "draft" ? "publish" : "reopen")} className="btn" />}
        {project.status === "open" && <Act action={setProjectStatus} values={{ locale, id, to: "closed" }} label={tr("closeProject")} />}
        {project.status === "draft" && <Act action={setProjectStatus} values={{ locale, id, to: "deleted" }} label={tr("deleteDraft")} className="btn danger" />}
      </div>}
      <section className="card stack">
        <p><strong>{tr(project.paymentType)}:</strong> {budget(locale, project)}{project.negotiable && ` (${tr("negotiable")})`}</p>
        {project.duration && <p><strong>{tr("duration")}:</strong> <bdi>{project.duration}</bdi></p>}
        {project.experience && <p><strong>{tr("experience")}:</strong> {tr(project.experience as "beginner" | "intermediate" | "expert")}</p>}
        <p><strong>{tr("needed")}:</strong> {project.freelancersNeeded}</p>
        {project.proposalDeadline && <p><strong>{tr("closesOn")}:</strong> {date(locale, project.proposalDeadline)}</p>}
        <p className="prewrap" dir="auto">{project.description}</p>
        <Tags items={(await skillNames("project", [id])).get(id)} />
      </section>
      {s && <Files locale={locale} kind="project" entityId={id} manage={false} />}
      {!s ? (open && <p className="card"><Link href={`${p}/login`}>{tr("loginToApply")}</Link></p>)
        : owner ? <Received locale={locale} projectId={id} />
        : <Mine locale={locale} projectId={id} userId={s.user.id} freelancer={s.roles.includes("freelancer")} verified={!!s.user.emailVerifiedAt} open={open} currency={project.currency} hourly={project.paymentType === "hourly"} />}
    </div>
  );
}

type L = "en" | "ar";
async function Mine({ locale, projectId, userId, freelancer, verified, open, currency, hourly }: { locale: L; projectId: string; userId: string; freelancer: boolean; verified: boolean; open: boolean; currency: string; hourly: boolean }) {
  const { t } = await import("@/lib/i18n"), tr = t(locale);
  const [mine] = await db.select().from(proposals).where(and(eq(proposals.projectId, projectId), eq(proposals.freelancerId, userId))).orderBy(desc(proposals.createdAt)).limit(1);
  const active = mine && mine.status !== "withdrawn" && mine.status !== "expired" ? mine : undefined;
  const editable = open && (!active || active.status === "submitted" || active.status === "viewed");
  if (!freelancer) return <p className="card muted">{tr("needRole")}</p>;
  if (!verified) return <p className="card">{tr("e_verify")}</p>;
  return (<>
    {(active || editable) ? <section className="card stack">
      <h2>{tr("yourProposal")}</h2>
      {active && <p><span className="tag">{tr(active.status as "submitted")}</span> {money(locale, active.price, active.currency)}, {active.deliveryDays} {tr("days")}</p>}
      {editable ? <ActionForm key={active?.id ?? "new"} action={saveProposal} locale={locale} submit={tr(active ? "updateProposal" : "sendProposal")}>
        <Hidden values={{ projectId }} />
        <label className="field"><span>{tr("coverLetter")}</span><textarea name="coverLetter" rows={6} minLength={50} maxLength={5000} required defaultValue={active?.coverLetter} /></label>
        <Field label={`${tr(hourly ? "pricePerHour" : "price")} (${currency})`} name="price" type="number" step="0.01" min="0.01" required dir="ltr" defaultValue={active ? active.price / 100 : ""} />
        <Field label={tr("deliveryDays")} name="deliveryDays" type="number" min={1} max={730} required defaultValue={active?.deliveryDays} />
      </ActionForm> : <p className="prewrap" dir="auto">{active!.coverLetter}</p>}
      {active && ["submitted", "viewed", "shortlisted"].includes(active.status) && <Act action={withdrawProposal} values={{ locale, id: active.id }} label={tr("withdraw")} />}
    </section> : <p className="card muted">{tr("notAccepting")}</p>}
    {active && <Files locale={locale} kind="proposal" entityId={active.id} manage={active.status === "submitted" || active.status === "viewed"} />}
  </>);
}

async function Received({ locale, projectId }: { locale: L; projectId: string }) {
  const { t } = await import("@/lib/i18n"), tr = t(locale);
  const rows = await db.select({ proposal: proposals, user: users, title: freelancerProfiles.title }).from(proposals)
    .innerJoin(users, eq(users.id, proposals.freelancerId)).leftJoin(freelancerProfiles, eq(freelancerProfiles.userId, users.id))
    .where(and(eq(proposals.projectId, projectId), ne(proposals.status, "withdrawn"), eq(users.status, "active"))).orderBy(desc(proposals.createdAt));
  const unseen = rows.filter((r) => r.proposal.status === "submitted").map((r) => r.proposal.id);
  // The page was authorised for this project's client above. updatedAt is kept: viewing is not an edit.
  if (unseen.length) await db.update(proposals).set({ status: "viewed", updatedAt: proposals.updatedAt as never }).where(and(inArray(proposals.id, unseen), eq(proposals.status, "submitted")));
  return (
    <section className="stack">
      <h2>{tr("proposals")} ({rows.length})</h2>
      <p className="muted">{tr("noHiring")}</p>
      {!rows.length && <p className="card muted">{tr("noProposals")}</p>}
      {rows.map(({ proposal: x, user, title }) => <article className="card stack" key={x.id}>
        <div className="row"><Picture kind="avatar" userId={user.id} className="avatar" /><div>
          <h3><Link href={`/${locale}/freelancers/${user.id}`}><bdi>{user.fullName}</bdi></Link></h3><p className="muted" dir="auto">{title}</p>
        </div></div>
        <p><strong>{money(locale, x.price, x.currency)}</strong>, {x.deliveryDays} {tr("days")} {x.status !== "submitted" && <span className="tag">{tr(x.status as "viewed")}</span>}</p>
        <p className="prewrap" dir="auto">{x.coverLetter}</p>
        <Files locale={locale} kind="proposal" entityId={x.id} manage={false} />
        {x.status !== "rejected" && <div className="row">
          <Act action={hire} values={{ locale, id: x.id }} label={tr("hire")} className="btn" />
          {x.status !== "shortlisted" && <Act action={reviewProposal} values={{ locale, id: x.id, to: "shortlisted" }} label={tr("shortlist")} className="btn" />}
          <Act action={reviewProposal} values={{ locale, id: x.id, to: "rejected" }} label={tr("reject")} />
        </div>}
      </article>)}
    </section>
  );
}
