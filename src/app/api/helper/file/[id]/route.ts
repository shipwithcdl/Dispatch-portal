import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { helperAuthorized } from "@/lib/helper-auth";
import { getFile } from "@/lib/storage";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!helperAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const [row] = await db.select().from(schema.fileQueue).where(eq(schema.fileQueue.id, Number(id))).limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await getFile(row.storageKey)), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
}
