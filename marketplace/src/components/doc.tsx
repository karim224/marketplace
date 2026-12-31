import { content } from "@/lib/content";
import { page, type Props } from "@/lib/page";
export async function Doc({ name, props }: { name: keyof typeof content; props: Props }) {
  const { locale } = await page(props), c = content[name][locale];
  return <div className="wrap stack" style={{ paddingBlock: "2rem", maxWidth: "48rem" }}><h1>{c.title}</h1>{c.note && <p className="card">{c.note}</p>}{c.items.map(([h, b]) => <section className="card" key={h}><h2>{h}</h2><p>{b}</p></section>)}</div>;
}
