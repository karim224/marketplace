import type { ComponentProps, ReactNode } from "react";
export function Field({ label, ...p }: { label: string } & ComponentProps<"input">) {
  return <label className="field"><span>{label}</span><input {...p} /></label>;
}
export function Select({ label, options, ...p }: { label: string; options: [string, string][] } & ComponentProps<"select">) {
  return <label className="field"><span>{label}</span><select {...p}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>;
}
export function Narrow({ title, children }: { title: string; children: ReactNode }) {
  return <div className="narrow"><div className="card stack"><h1>{title}</h1>{children}</div></div>;
}
