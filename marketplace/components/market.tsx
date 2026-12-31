import Link from "next/link";
import { t, type Locale } from "@/lib/i18n";
import { files } from "@/lib/queries";
import { deleteFile, uploadFile } from "@/lib/market";
import type { Kind } from "@/lib/files";
import { ActionForm } from "./form";

const tag = (l: Locale) => (l === "ar" ? "ar-EG" : "en");
export const money = (l: Locale, minor: number, currency: string) => new Intl.NumberFormat(tag(l), { style: "currency", currency }).format(minor / 100);
export const date = (l: Locale, d: Date) => new Intl.DateTimeFormat(tag(l), { dateStyle: "medium", timeZone: "UTC" }).format(d);
export function budget(l: Locale, p: { budgetMin: number | null; budgetMax: number | null; currency: string }) {
  const values = [...new Set([p.budgetMin, p.budgetMax].filter((v) => v !== null))];
  return values.length ? values.map((v) => money(l, v, p.currency)).join(" – ") : t(l)("notSet");
}
export const Tags = ({ items }: { items?: string[] }) => (items?.length ? <div className="tags">{items.map((s) => <span className="tag" key={s} dir="auto">{s}</span>)}</div> : null);
export const Hidden = ({ values }: { values: Record<string, string> }) => <>{Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>;
/** A one-button form for a server action. */
export function Act({ action, values, label, className = "btn alt" }: { action: (f: FormData) => Promise<void>; values: Record<string, string>; label: string; className?: string }) {
  return <form action={action}><Hidden values={values} /><button className={className}>{label}</button></form>;
}

export async function Picture({ kind, userId, className }: { kind: "avatar" | "cover"; userId: string; className: string }) {
  const [a] = await files(kind, userId);
  if (a) return <img className={className} src={`/api/files/${a.id}`} alt="" />;
  return kind === "avatar" ? <span className={className} aria-hidden /> : null;
}

/** Attachment list; with `manage`, also upload and remove controls. */
export async function Files({ locale, kind, entityId, manage = true }: { locale: Locale; kind: Kind; entityId: string; manage?: boolean }) {
  const tr = t(locale), rows = await files(kind, entityId), image = kind === "avatar" || kind === "cover";
  if (!manage && !rows.length) return null;
  return (
    <section className="card stack">
      <h2>{tr(kind === "avatar" ? "avatar" : kind === "cover" ? "coverPic" : "attachments")}</h2>
      {rows.length > 0 && <div className="grid-cards">{rows.map((a) => <div key={a.id} className="stack">
        <a href={`/api/files/${a.id}`}>{a.mimeType.startsWith("image/") ? <img className={kind === "avatar" ? "avatar" : "thumb"} src={`/api/files/${a.id}`} alt={a.fileName} /> : <bdi>{a.fileName}</bdi>}</a>
        {manage && <Act action={deleteFile} values={{ locale, id: a.id }} label={tr("remove")} />}
      </div>)}</div>}
      {manage && <ActionForm action={uploadFile} locale={locale} submit={tr("upload")} reset>
        <Hidden values={{ kind, entityId }} />
        <label className="field"><span>{tr("addFile")}. {tr(image ? "imageHelp" : "fileHelp")}</span><input type="file" name="file" required accept={image ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf"} /></label>
      </ActionForm>}
    </section>
  );
}

export function Pager({ locale, path, query, page, total, size }: { locale: Locale; path: string; query: Record<string, string>; page: number; total: number; size: number }) {
  const tr = t(locale), href = (n: number) => `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter(([, v]) => v)), page: String(n) })}`;
  return <nav className="row">{page > 1 && <Link className="btn alt" href={href(page - 1)}>{tr("prev")}</Link>}{page * size < total && <Link className="btn alt" href={href(page + 1)}>{tr("next")}</Link>}</nav>;
}
