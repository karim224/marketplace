import { and, count, eq, gt } from "drizzle-orm";
import { db, rateLimitEvents } from "@/db";
/** Records the attempt first, then counts, so parallel requests cannot slip past. */
export async function allow(key: string, max: number, windowMin = 15) {
  await db.insert(rateLimitEvents).values({ key });
  const [r] = await db.select({ n: count() }).from(rateLimitEvents)
    .where(and(eq(rateLimitEvents.key, key), gt(rateLimitEvents.createdAt, new Date(Date.now() - windowMin * 60_000))));
  return r.n <= max;
}
