"use client";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import type { State } from "@/lib/actions";
import { t, isKey, type Locale } from "@/lib/i18n";

export function ActionForm({ action, locale, submit, children, danger, reset }: { action: (s: State, f: FormData) => Promise<State>; locale: Locale; submit: string; children?: ReactNode; danger?: boolean; reset?: boolean }) {
  const [state, run, pending] = useActionState(action, {});
  const tr = t(locale);
  const [tooBig, setTooBig] = useState(false);
  // React resets forms after an action; keeping what was typed avoids losing it on a validation error.
  return (
    <form method="post" className="stack" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); const big = [...f.values()].some((v) => v instanceof File && v.size > 5 * 1024 * 1024); setTooBig(big); if (big) return; startTransition(() => run(f)); if (reset) form.reset(); }}>
      <input type="hidden" name="locale" value={locale} />
      {children}
      {isKey(state.error) && <p role="alert" className="alert error">{tr(state.error)}</p>}
      {tooBig && <p role="alert" className="alert error">{tr("e_file")}</p>}
      {isKey(state.notice) && <p role="status" className="alert ok">{tr(state.notice)}</p>}
      {state.codes && <div role="status" className="alert ok"><p>{tr("recovery")}</p><pre dir="ltr">{state.codes.join("\n")}</pre></div>}
      <button className={danger ? "btn danger" : "btn"} disabled={pending} aria-busy={pending}>{pending ? "…" : submit}</button>
    </form>
  );
}
