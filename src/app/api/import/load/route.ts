import { z } from "zod";
import { db, schema } from "@/db";
import { helperAuthorized } from "@/lib/helper-auth";
import { toCents } from "@/lib/money";

// Claude's morning email check posts each rate con / BOL it finds here.
// Authorization: Bearer <IMPORT_TOKEN>
const Body = z.object({
  driverId: z.string(),
  loadNumber: z.string().min(1),
  puDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), puCity: z.string(), puState: z.string().length(2),
  dropDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(), dropCity: z.string(), dropState: z.string().length(2),
  broker: z.string().nullable().optional(), poNumber: z.string().nullable().optional(), proNumber: z.string().nullable().optional(), orderNumber: z.string().nullable().optional(),
  rate: z.number().nonnegative(), detention: z.number().nullable().optional(), layover: z.number().nullable().optional(),
  rateConFile: z.string().nullable().optional(), bolFile: z.string().nullable().optional(),
  sourceMailbox: z.string().nullable().optional(), sourceMessageId: z.string().nullable().optional(),
});

export async function POST(req: Request) {
  if (!helperAuthorized(req, "IMPORT_TOKEN")) return new Response("Unauthorized", { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });
  const b = parsed.data;
  const v = {
    ...b, puState: b.puState.toUpperCase(), dropState: b.dropState.toUpperCase(), dropDate: b.dropDate ?? null,
    rate: toCents(b.rate), detention: b.detention == null ? null : toCents(b.detention), layover: b.layover == null ? null : toCents(b.layover),
  };
  // Existing load (same driver + load number): only fill in the BOL file, never overwrite Denis's edits.
  const rows = await db.insert(schema.loads).values(v).onConflictDoUpdate({
    target: [schema.loads.driverId, schema.loads.loadNumber],
    set: v.bolFile ? { bolFile: v.bolFile } : { loadNumber: v.loadNumber },
  }).returning({ id: schema.loads.id });
  await db.insert(schema.activity).values({ action: "import.load", detail: { driverId: b.driverId, loadNumber: b.loadNumber } });
  return Response.json({ ok: true, id: rows[0]?.id });
}
