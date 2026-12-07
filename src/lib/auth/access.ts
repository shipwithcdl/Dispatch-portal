import "server-only";
import { redirect } from "next/navigation";
import { getSession, SessionUser } from "./session";

/** Any logged-in user, or redirect to the login page. */
export async function requireUser(): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect("/login");
  return u;
}

/** Denis only. Throws for viewers: every change must go through this. */
export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role !== "admin") throw new Error("Not allowed: view-only account");
  return u;
}

export function canSeeCompany(u: SessionUser, companyId: string): boolean {
  return u.companyScope === null || u.companyScope === companyId;
}

/** Company ids this user may see, from the full list. */
export function visibleCompanies<T extends { id: string }>(u: SessionUser, all: T[]): T[] {
  return all.filter((c) => canSeeCompany(u, c.id));
}

/** For admin-only pages: viewers are sent back to the schedule. */
export async function adminPage(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/");
  return u;
}
