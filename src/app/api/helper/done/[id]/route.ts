import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { helperAuthorized } from "@/lib/helper-auth";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!helperAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { error?: string };
  await db.update(schema.fileQueue).set(body.error ? { error: String(body.error).slice(0, 500) } : { savedAt: new Date(), error: null })
    .where(eq(schema.fileQueue.id, Number(id)));
  return Response.json({ ok: true });
}
