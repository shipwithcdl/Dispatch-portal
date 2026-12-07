import { timingSafeEqual } from "node:crypto";
import { scanAll } from "@/lib/mail-scan";

// Called by the host's scheduler at 9:00 AM Eastern, Monday to Friday,
// with header  Authorization: Bearer <CRON_SECRET>
export const maxDuration = 300;

export async function GET(req: Request) {
  const want = process.env.CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (want.length < 32 || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await scanAll());
}
