"use client";
export function ThemeToggle({ label }: { label: string }) {
  return <button type="button" className="link" onClick={() => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  }}>{label}</button>;
}
