import { Cents, tenPercent } from "./money";
import { WeekInfo } from "./weeks";

export interface StubDriver {
  companyId: "colibri" | "partner";
  companyName: string;
  isOwner: boolean;
  /** Colibri only: ELD assist amount from Dzmitry's monthly Sharp ELD invoice (cents) */
  eldAssist?: Cents | null;
  /** Partnerbc: DAT load board $65, last week of the month */
  hasDat?: boolean;
  /** Partnerbc: weekly fuel file from Aleksandr Erobkin */
  hasFuel?: boolean;
}

export interface StubLoad {
  loadNumber: string;
  rate: Cents;
  detention?: Cents | null;
  layover?: Cents | null;
}

export interface StubAdjustment {
  type: "add" | "ded" | "fix";
  description?: string | null;
  /** for "fix": the key of the line being corrected */
  lineKey?: string | null;
  amount: Cents;
}

export interface StubInputs {
  driver: StubDriver;
  week: WeekInfo;
  loads: StubLoad[];
  /** insurance for the month (cents); undefined = not entered yet, null = no insurance this month */
  insurance?: Cents | null;
  /** weekly fuel (cents); undefined = file not received yet */
  fuel?: Cents | null;
  adjustments?: StubAdjustment[];
}

export interface StubLine {
  key: string;
  label: string;
  amount: Cents | null; // null = waiting for an amount
  waitingFor?: string;
}

export interface StubResult {
  gross: Cents;
  additions: StubLine[];
  deductions: StubLine[];
  addTotal: Cents;
  dedTotal: Cents;
  net: Cents;
  /** reasons the stub cannot be emailed yet */
  blockers: string[];
}

export const ELD_MONTHLY: Cents = 2500;
export const PREPASS: Cents = 1765;
export const DAT_LOADBOARD: Cents = 6500;

export function computePaystub(inp: StubInputs): StubResult {
  const { driver, week, loads } = inp;
  if (driver.isOwner) throw new Error("Owners do not get paystubs");

  const gross = loads.reduce((a, l) => a + l.rate, 0);

  const additions: StubLine[] = [];
  for (const l of loads) {
    if (l.detention) additions.push({ key: `det:${l.loadNumber}`, label: `Detention, load ${l.loadNumber}`, amount: l.detention });
    if (l.layover) additions.push({ key: `lay:${l.loadNumber}`, label: `Layover, load ${l.loadNumber}`, amount: l.layover });
  }

  const deductions: StubLine[] = [{ key: "company10", label: `${driver.companyName} (10%)`, amount: tenPercent(gross) }];

  if (driver.companyId === "colibri" && week.isFirstOfMonth) {
    deductions.push({ key: "eldMonthly", label: "ELD Monthly", amount: ELD_MONTHLY });
    if (driver.eldAssist == null) {
      deductions.push({ key: "eldAssist", label: "ELD Assist", amount: null, waitingFor: "Sharp ELD invoice" });
    } else {
      deductions.push({ key: "eldAssist", label: "ELD Assist", amount: driver.eldAssist });
    }
    deductions.push({ key: "prepass", label: "Prepass", amount: PREPASS });
  }

  if (driver.hasDat && week.isLastOfMonth) {
    deductions.push({ key: "dat", label: "DAT Loadboard", amount: DAT_LOADBOARD });
  }

  if (driver.hasFuel) {
    if (inp.fuel === undefined) {
      deductions.push({ key: "fuel", label: "Fuel", amount: null, waitingFor: "fuel email" });
    } else if (inp.fuel !== null) {
      deductions.push({ key: "fuel", label: "Fuel", amount: inp.fuel });
    }
  }

  if (week.isLastOfMonth) {
    const label = `Insurance (${week.monthName})`;
    if (inp.insurance === undefined) {
      deductions.push({ key: "insurance", label, amount: null, waitingFor: "insurance amount" });
    } else if (inp.insurance !== null) {
      deductions.push({ key: "insurance", label, amount: inp.insurance });
    }
  }

  // Manual changes from the review box
  (inp.adjustments ?? []).forEach((a, i) => {
    if (a.type === "add") additions.push({ key: `adj:${i}`, label: a.description || "Addition", amount: a.amount });
    else if (a.type === "ded") deductions.push({ key: `adj:${i}`, label: a.description || "Deduction", amount: a.amount });
    else {
      const line = [...additions, ...deductions].find((x) => x.key === a.lineKey);
      if (line) {
        line.amount = a.amount;
        line.waitingFor = undefined;
      }
    }
  });

  const finalBlockers = [...additions, ...deductions].filter((l) => l.amount === null).map((l) => `${l.label}: waiting for ${l.waitingFor}`);
  const addTotal = additions.reduce((a, l) => a + (l.amount ?? 0), 0);
  const dedTotal = deductions.reduce((a, l) => a + (l.amount ?? 0), 0);
  return { gross, additions, deductions, addTotal, dedTotal, net: gross + addTotal - dedTotal, blockers: finalBlockers };
}
