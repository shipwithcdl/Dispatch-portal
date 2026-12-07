import { asc, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { helperAuthorized } from "@/lib/helper-auth";

export async function GET(req: Request) {
  if (!helperAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  const rows = await db.select({ id: schema.fileQueue.id, targetPath: schema.fileQueue.targetPath }).from(schema.fileQueue)
    .where(isNull(schema.fileQueue.savedAt)).orderBy(asc(schema.fileQueue.id)).limit(50);
  return Response.json(rows);
}
