export default function Loading() { return <div className="wrap grid-cards" style={{ paddingBlock: "2rem" }}>{[0, 1, 2].map((i) => <div key={i} className="skeleton" />)}</div>; }
