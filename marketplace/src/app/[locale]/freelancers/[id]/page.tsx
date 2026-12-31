import { Invite } from "@/components/invite";
import { notFound } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, portfolioItems } from "@/db";
import { page, type Props } from "@/lib/page";
import { files, publicFreelancer, skillNames } from "@/lib/queries";
import { date, money, Picture, Tags } from "@/components/market";

export default async function Freelancer(props: Props) {
  const { locale, tr } = await page(props);
  const { id } = (await props.params) as { locale: string; id: string };
  const r = await publicFreelancer(id);
  if (!r) notFound();
  const { user, profile } = r;
  const work = await db.select().from(portfolioItems).where(and(eq(portfolioItems.userId, id), eq(portfolioItems.isPublic, true), isNull(portfolioItems.deletedAt))).orderBy(desc(portfolioItems.createdAt));
  const media = await Promise.all(work.map((w) => files("portfolio", w.id)));
  return (
    <div className="wrap stack page slim">
      <Picture kind="cover" userId={id} className="banner" />
      <div className="row"><Picture kind="avatar" userId={id} className="avatar" /><div><h1><bdi>{user.fullName}</bdi></h1><p dir="auto">{profile.title}</p></div></div>
      <section className="card stack">
        <p className="muted"><bdi>{user.country}</bdi>. {tr("memberSince")} {date(locale, user.createdAt)}. {tr(profile.available ? "available" : "unavailable")}</p>
        {profile.hourlyRate !== null && <p><strong>{tr("rate")}:</strong> {money(locale, profile.hourlyRate, profile.currency)}</p>}
        {profile.experience && <p><strong>{tr("experience")}:</strong> {tr(profile.experience)}</p>}
        {profile.languages && <p><strong>{tr("languages")}:</strong> <bdi>{profile.languages}</bdi></p>}
        {profile.bio && <p className="prewrap" dir="auto">{profile.bio}</p>}
        <Tags items={(await skillNames("freelancer", [id])).get(id)} />
      </section>
      <h2>{tr("portfolio")}</h2>
      {!work.length && <p className="card muted">{tr("noPublicWork")}</p>}
      {work.map((w, i) => <article className="card stack" key={w.id}>
        <h3 dir="auto"><strong>{w.title}</strong></h3>
        {w.completedAt && <p className="muted">{tr("completedOn")}: {date(locale, w.completedAt)}</p>}
        {w.description && <p className="prewrap" dir="auto">{w.description}</p>}
        {w.tools && <p><strong>{tr("tools")}:</strong> <bdi>{w.tools}</bdi></p>}
        {w.url && <p><a href={w.url} rel="noopener noreferrer nofollow ugc" target="_blank" dir="ltr">{w.url}</a></p>}
        {media[i].length > 0 && <div className="grid-cards">{media[i].map((a) => <a key={a.id} href={`/api/files/${a.id}`}>{a.mimeType.startsWith("image/") ? <img className="thumb" src={`/api/files/${a.id}`} alt={w.title} /> : <bdi>{a.fileName}</bdi>}</a>)}</div>}
      </article>)}
      <Invite locale={locale} freelancerId={id} />
    </div>
  );
}
