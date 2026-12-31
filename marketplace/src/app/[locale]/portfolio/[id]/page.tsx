import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db, portfolioItems } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { isId } from "@/lib/queries";
import { deletePortfolio } from "@/lib/market";
import { Act, Files } from "@/components/market";
import { WorkForm } from "../form";

export default async function Work(props: Props) {
  const { locale, tr } = await page(props);
  const { user } = await requireUser(locale);
  const { id } = (await props.params) as { locale: string; id: string };
  if (!isId(id)) notFound();
  const [item] = await db.select().from(portfolioItems).where(and(eq(portfolioItems.id, id), eq(portfolioItems.userId, user.id), isNull(portfolioItems.deletedAt)));
  if (!item) notFound();
  return (
    <div className="wrap stack page slim">
      <h1 dir="auto">{item.title}</h1>
      <Files locale={locale} kind="portfolio" entityId={id} />
      <section className="card"><WorkForm locale={locale} item={item} /></section>
      <Act action={deletePortfolio} values={{ locale, id }} label={tr("deleteWork")} className="btn danger" />
    </div>
  );
}
