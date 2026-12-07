import { getSession } from "@/lib/auth/session";
import { buildStub } from "@/lib/data";
import { stubFileName, stubPdf } from "@/lib/paystub-output";

export async function GET(_req: Request, ctx: { params: Promise<{ driver: string; week: string }> }) {
  const u = await getSession();
  if (!u) return new Response("Not signed in", { status: 401 });
  const { driver, week } = await ctx.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return new Response("Bad week", { status: 400 });
  const v = await buildStub(u, driver, week);
  if (!v) return new Response("Not found", { status: 404 });
  // viewers may only open stubs Denis already generated
  if (u.role !== "admin" && !v.paystub) return new Response("Not found", { status: 404 });
  const pdf = await stubPdf(v);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${stubFileName(v).replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
