import { and, eq, isNull } from "drizzle-orm";
import { db, attachments } from "@/db";
import { currentUser } from "@/lib/auth";
import { canRead, isId } from "@/lib/queries";
import { getObject } from "@/lib/storage";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, missing = new Response("Not found", { status: 404 });
  if (!isId(id)) return missing;
  const [a] = await db.select().from(attachments).where(and(eq(attachments.id, id), isNull(attachments.deletedAt)));
  if (!a || !(await canRead(a, (await currentUser())?.user.id))) return missing;
  return new Response(new Uint8Array(await getObject(a.storageKey)), { headers: {
    "Content-Type": a.mimeType, "Cache-Control": "private, no-cache, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${a.mimeType === "application/pdf" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(a.fileName)}`,
  } });
}
