"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth/access";
import { buildStub } from "@/lib/data";
import { toCents } from "@/lib/money";
import { weekInfo } from "@/lib/weeks";
import { queuePaystubFile, sendPaystubEmail } from "@/lib/paystub-output";

async function log(userId: number, action: string, detail: unknown) {
  await db.insert(schema.activity).values({ userId, action, detail });
}

async function ensureStub(driverId: string, weekStart: string) {
  const [s] = await db.select().from(schema.paystubs).where(and(eq(schema.paystubs.driverId, driverId), eq(schema.paystubs.weekStart, weekStart))).limit(1);
  if (s) return s;
  const [n] = await db.insert(schema.paystubs).values({ driverId, weekStart }).returning();
  return n;
}

/** After any change: bump version, re-save PDF to the flash drive queue. */
async function touch(u: Awaited<ReturnType<typeof requireAdmin>>, driverId: string, weekStart: string, bump: boolean, revalidate = true) {
  const s = await ensureStub(driverId, weekStart);
  if (s.emailedAt) throw new Error("This paystub was already emailed and is locked.");
  if (bump) await db.update(schema.paystubs).set({ version: s.version + 1, generatedAt: new Date() }).where(eq(schema.paystubs.id, s.id));
  const view = await buildStub(u, driverId, weekStart);
  if (view) {
    const path = await queuePaystubFile(view);
    await db.update(schema.paystubs).set({ savedPath: path }).where(eq(schema.paystubs.id, s.id));
  }
  if (revalidate) {
    revalidatePath(`/paystub/${driverId}/${weekStart}`);
    revalidatePath("/");
  }
}

/** Called while the paystub page renders the first time (no revalidation allowed there). */
export async function generatePaystub(driverId: string, weekStart: string) {
  const u = await requireAdmin();
  const w = weekInfo(weekStart).start;
  await ensureStub(driverId, w);
  await touch(u, driverId, w, false, false);
  await log(u.id, "paystub.generate", { driverId, week: w });
}

export async function addAdjustment(driverId: string, weekStart: string, _prev: string | undefined, form: FormData): Promise<string | undefined> {
  const u = await requireAdmin();
  const type = String(form.get("type")) as "add" | "ded" | "fix";
  const amountRaw = String(form.get("amount") ?? "").trim();
  if (!["add", "ded", "fix"].includes(type)) return "Pick what to change.";
  let amount: number;
  try { amount = toCents(amountRaw); } catch { return "Enter an amount, like 150 or 150.25."; }
  if (!amountRaw || amount < 0) return "Enter an amount of 0 or more.";
  const description = String(form.get("description") ?? "").trim() || null;
  const lineKey = String(form.get("lineKey") ?? "") || null;
  if (type !== "fix" && !description) return "Add a short description.";
  if (type === "fix" && !lineKey) return "Pick the line to correct.";
  const s = await ensureStub(driverId, weekStart);
  if (s.emailedAt) return "This paystub was already emailed and is locked.";
  await db.insert(schema.paystubAdjustments).values({ paystubId: s.id, type, description, lineKey, amount });
  await touch(u, driverId, weekStart, true);
  await log(u.id, "paystub.adjust", { driverId, weekStart, type, description, lineKey, amount });
  return undefined;
}

export async function removeAdjustment(driverId: string, weekStart: string, adjustmentId: number) {
  const u = await requireAdmin();
  const s = await ensureStub(driverId, weekStart);
  if (s.emailedAt) throw new Error("Locked");
  await db.delete(schema.paystubAdjustments).where(and(eq(schema.paystubAdjustments.id, adjustmentId), eq(schema.paystubAdjustments.paystubId, s.id)));
  await touch(u, driverId, weekStart, true);
  await log(u.id, "paystub.adjust.remove", { driverId, weekStart, adjustmentId });
}

export async function setInsurance(driverId: string, weekStart: string, _prev: string | undefined, form: FormData): Promise<string | undefined> {
  const u = await requireAdmin();
  const none = form.get("none") === "1";
  let amount: number | null = null;
  if (!none) {
    try { amount = toCents(String(form.get("amount") ?? "")); } catch { return "Enter the insurance amount."; }
    if (!(amount > 0)) return "Enter the insurance amount.";
  }
  const month = weekInfo(weekStart).month;
  await db.insert(schema.insurance).values({ driverId, month, amount }).onConflictDoUpdate({ target: [schema.insurance.driverId, schema.insurance.month], set: { amount } });
  await touch(u, driverId, weekStart, true);
  await log(u.id, "insurance.set", { driverId, month, amount });
  return undefined;
}

export async function emailPaystub(driverId: string, weekStart: string, _prev: string | undefined): Promise<string | undefined> {
  const u = await requireAdmin();
  const view = await buildStub(u, driverId, weekStart);
  if (!view) return "Paystub not found.";
  if (view.paystub?.emailedAt) return "Already emailed.";
  if (view.result.blockers.length) return "Can't send yet: " + view.result.blockers.join("; ");
  try {
    await sendPaystubEmail(view);
  } catch (e) {
    return "Email failed: " + (e instanceof Error ? e.message : String(e));
  }
  const s = await ensureStub(driverId, weekStart);
  await db.update(schema.paystubs).set({ emailedAt: new Date(), snapshot: view.result }).where(eq(schema.paystubs.id, s.id));
  await log(u.id, "paystub.email", { driverId, weekStart, to: view.company.paystubTo });
  revalidatePath(`/paystub/${driverId}/${weekStart}`);
  revalidatePath("/");
  return undefined;
}
