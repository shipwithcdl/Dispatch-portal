"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth/access";
import { toCents } from "@/lib/money";

const str = (f: FormData, k: string) => { const v = String(f.get(k) ?? "").trim(); return v === "" ? null : v; };
const tri = (f: FormData, k: string) => { const v = f.get(k); return v === "yes" ? true : v === "no" ? false : null; };
const money = (f: FormData, k: string) => { const v = str(f, k); return v === null ? null : toCents(v); };

export async function saveDriver(id: string, _prev: string | undefined, f: FormData): Promise<string | undefined> {
  const u = await requireAdmin();
  const vin = str(f, "vin");
  if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(vin)) return "VIN must be 17 letters/numbers (no I, O or Q).";
  await db.update(schema.drivers).set({
    phone: str(f, "phone"), hometown: str(f, "hometown"), truckNumber: str(f, "truckNumber"), trailerNumber: str(f, "trailerNumber"),
    vin: vin?.toUpperCase() ?? null, usCitizen: tri(f, "usCitizen"), twic: tri(f, "twic"), businessName: str(f, "businessName"),
  }).where(eq(schema.drivers.id, id));
  await db.insert(schema.activity).values({ userId: u.id, action: "driver.save", detail: { id } });
  revalidatePath("/");
  redirect("/");
}

export async function saveLoad(id: number | null, _prev: string | undefined, f: FormData): Promise<string | undefined> {
  const u = await requireAdmin();
  const need = ["driverId", "puDate", "puCity", "puState", "dropCity", "dropState", "loadNumber", "rate"];
  for (const k of need) if (!str(f, k)) return "Fill in driver, pickup date, cities, states, load number and rate.";
  let rate: number, detention: number | null, layover: number | null;
  try { rate = toCents(str(f, "rate")!); detention = money(f, "detention"); layover = money(f, "layover"); } catch { return "Check the dollar amounts."; }
  const v = {
    driverId: str(f, "driverId")!, puDate: str(f, "puDate")!, puCity: str(f, "puCity")!, puState: str(f, "puState")!.toUpperCase(),
    dropDate: str(f, "dropDate"), dropCity: str(f, "dropCity")!, dropState: str(f, "dropState")!.toUpperCase(),
    broker: str(f, "broker"), loadNumber: str(f, "loadNumber")!, poNumber: str(f, "poNumber"), proNumber: str(f, "proNumber"), orderNumber: str(f, "orderNumber"),
    rate, detention, layover,
  };
  try {
    if (id) await db.update(schema.loads).set(v).where(eq(schema.loads.id, id));
    else await db.insert(schema.loads).values(v);
  } catch {
    return "That driver already has a load with this load number.";
  }
  await db.insert(schema.activity).values({ userId: u.id, action: id ? "load.edit" : "load.add", detail: v });
  revalidatePath("/");
  redirect(`/?week=${v.puDate}`);
}

export async function addViewer(_prev: string | undefined, f: FormData): Promise<string | undefined> {
  const u = await requireAdmin();
  const name = str(f, "name"), email = str(f, "email")?.toLowerCase(), password = String(f.get("password") ?? "");
  if (!name || !email) return "Enter name and email.";
  if (password.length < 10) return "Password must be at least 10 characters.";
  const [exists] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (exists) return "That email already has a login.";
  // Viewers are always view-only and Partnerbc LLC only (Denis's rule).
  await db.insert(schema.users).values({ name, email, passwordHash: await bcrypt.hash(password, 12), role: "viewer", companyScope: "partner" });
  await db.insert(schema.activity).values({ userId: u.id, action: "user.add", detail: { email } });
  revalidatePath("/users");
  return "ok";
}

export async function removeUser(id: number) {
  const u = await requireAdmin();
  const [t] = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  if (!t || t.role === "admin") throw new Error("Admin logins can't be removed here.");
  await db.delete(schema.users).where(eq(schema.users.id, id));
  await db.insert(schema.activity).values({ userId: u.id, action: "user.remove", detail: { email: t.email } });
  revalidatePath("/users");
}

export async function scanNow(): Promise<string> {
  const u = await requireAdmin();
  const { scanAll } = await import("@/lib/mail-scan");
  const r = await scanAll();
  await db.insert(schema.activity).values({ userId: u.id, action: "mail.scan.manual", detail: r });
  revalidatePath("/mailboxes");
  revalidatePath("/");
  return r.map((x) => `${x.mailbox}: ${x.loadsAdded} new loads, ${x.bolsMatched} BOLs${x.errors.length ? ` (${x.errors[0]})` : ""}`).join("\n");
}
