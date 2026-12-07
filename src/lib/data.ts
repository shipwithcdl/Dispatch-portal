import "server-only";
import { and, asc, between, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { SessionUser } from "./auth/session";
import { canSeeCompany } from "./auth/access";
import { computePaystub, StubResult } from "./paystub";
import { addDays, mmddyy, weekInfo, WeekInfo } from "./weeks";

export type Company = typeof schema.companies.$inferSelect;
export type Driver = typeof schema.drivers.$inferSelect;
export type Load = typeof schema.loads.$inferSelect;

export const DRIVE_ROOT = "D:\\Safety and Compliance";

export async function companiesFor(u: SessionUser): Promise<Company[]> {
  const all = await db.select().from(schema.companies).orderBy(asc(schema.companies.sortOrder));
  return all.filter((c) => canSeeCompany(u, c.id));
}

export async function driversFor(u: SessionUser): Promise<Driver[]> {
  const all = await db.select().from(schema.drivers).where(eq(schema.drivers.active, true)).orderBy(asc(schema.drivers.sortOrder));
  return all.filter((d) => canSeeCompany(u, d.companyId));
}

/** Loads touching the week: picked up or dropped in it. */
export async function loadsInWeek(driverIds: string[], start: string): Promise<Load[]> {
  if (!driverIds.length) return [];
  const end = addDays(start, 6);
  return db.select().from(schema.loads).where(and(
    inArray(schema.loads.driverId, driverIds),
    or(between(schema.loads.puDate, start, end), between(schema.loads.dropDate, start, end)),
  )).orderBy(asc(schema.loads.puDate));
}

/** Pay counts loads by PICKUP date. */
export function payLoads(loads: Load[], driverId: string, start: string): Load[] {
  const end = addDays(start, 6);
  return loads.filter((l) => l.driverId === driverId && l.puDate >= start && l.puDate <= end);
}

export function paystubPath(c: Company, d: Driver, w: WeekInfo): string {
  return `${DRIVE_ROOT}\\${c.folderName}\\Drivers\\${d.folderName}\\Paystubs\\${d.lastName}, ${d.firstName} ${mmddyy(w.start)} - ${mmddyy(w.end)}.pdf`;
}

export interface StubView {
  company: Company;
  driver: Driver;
  week: WeekInfo;
  loads: Load[];
  result: StubResult;
  paystub: typeof schema.paystubs.$inferSelect | null;
  adjustments: (typeof schema.paystubAdjustments.$inferSelect)[];
  savedPath: string;
  insuranceEntered: boolean;
}

export async function buildStub(u: SessionUser, driverId: string, anyDay: string): Promise<StubView | null> {
  const [driver] = await db.select().from(schema.drivers).where(eq(schema.drivers.id, driverId)).limit(1);
  if (!driver || driver.isOwner || !canSeeCompany(u, driver.companyId)) return null;
  const [company] = await db.select().from(schema.companies).where(eq(schema.companies.id, driver.companyId)).limit(1);
  const week = weekInfo(anyDay);
  const loads = payLoads(await loadsInWeek([driver.id], week.start), driver.id, week.start);

  const [eld] = await db.select().from(schema.eldCharges).where(and(eq(schema.eldCharges.driverId, driver.id), eq(schema.eldCharges.month, week.month))).limit(1);
  const [ins] = await db.select().from(schema.insurance).where(and(eq(schema.insurance.driverId, driver.id), eq(schema.insurance.month, week.month))).limit(1);
  const [fu] = await db.select().from(schema.fuel).where(and(eq(schema.fuel.driverId, driver.id), eq(schema.fuel.weekStart, week.start))).limit(1);
  const [paystub] = await db.select().from(schema.paystubs).where(and(eq(schema.paystubs.driverId, driver.id), eq(schema.paystubs.weekStart, week.start))).limit(1);
  const adjustments = paystub ? await db.select().from(schema.paystubAdjustments).where(eq(schema.paystubAdjustments.paystubId, paystub.id)).orderBy(asc(schema.paystubAdjustments.id)) : [];

  const result = computePaystub({
    driver: { companyId: company.id as "colibri" | "partner", companyName: company.name, isOwner: false, eldAssist: eld ? eld.eldAssist : null, hasDat: driver.hasDat, hasFuel: driver.hasFuel },
    week,
    loads: loads.map((l) => ({ loadNumber: l.loadNumber, rate: l.rate, detention: l.detention, layover: l.layover })),
    insurance: ins ? ins.amount : undefined,
    fuel: fu ? fu.amount : undefined,
    adjustments: adjustments.map((a) => ({ type: a.type, description: a.description, lineKey: a.lineKey, amount: a.amount })),
  });
  return { company, driver, week, loads, result, paystub: paystub ?? null, adjustments, savedPath: paystubPath(company, driver, week), insuranceEntered: !!ins };
}
