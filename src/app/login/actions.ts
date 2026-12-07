"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { createSession, deleteSession } from "@/lib/auth/session";

// Simple brute-force brake: 5 wrong passwords per email -> wait 15 minutes.
let dummyHash: string | undefined; // equal-time check for unknown emails
const fails = new Map<string, { n: number; until: number }>();

export async function login(_prev: string | undefined, form: FormData): Promise<string | undefined> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return "Enter your email and password.";
  const f = fails.get(email);
  if (f && f.until > Date.now()) return "Too many tries. Wait 15 minutes and try again.";

  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  const ok = u ? await bcrypt.compare(password, u.passwordHash) : await bcrypt.compare(password, (dummyHash ??= await bcrypt.hash("not-a-user", 12)));
  if (!u || !ok) {
    const n = (f?.n ?? 0) + 1;
    fails.set(email, { n, until: n >= 5 ? Date.now() + 15 * 60_000 : 0 });
    return "Wrong email or password.";
  }
  fails.delete(email);
  await createSession({ id: u.id, name: u.name, email: u.email, role: u.role, companyScope: u.companyScope });
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
