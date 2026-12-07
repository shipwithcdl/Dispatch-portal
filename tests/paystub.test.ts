import { describe, expect, it } from "vitest";
import { computePaystub } from "../src/lib/paystub";
import { weekInfo, previousWeekStart, mmddyy } from "../src/lib/weeks";
import { fmt, toCents } from "../src/lib/money";

const colibri = { companyId: "colibri" as const, companyName: "Colibri Trans Inc", isOwner: false, eldAssist: 1500 };
const gaifulin = { companyId: "partner" as const, companyName: "Partnerbc LLC", isOwner: false, hasDat: true, hasFuel: true };

describe("weeks", () => {
  it("assigns weeks to the month of their Sunday", () => {
    const nov23 = weekInfo("2026-11-25");
    expect(nov23.start).toBe("2026-11-23");
    expect(nov23.isLastOfMonth).toBe(true);
    expect(nov23.monthName).toBe("November");
    const nov30 = weekInfo("2026-12-02");
    expect(nov30.start).toBe("2026-11-30");
    expect(nov30.isFirstOfMonth).toBe(true);
    expect(nov30.month).toBe("2026-12");
    const dec7 = weekInfo("2026-12-07");
    expect(dec7.isFirstOfMonth || dec7.isLastOfMonth).toBe(false);
  });
  it("finds last week on Monday", () => {
    expect(previousWeekStart("2026-12-07")).toBe("2026-11-30");
    expect(mmddyy("2026-11-30")).toBe("11-30-26");
  });
});

describe("paystub", () => {
  it("takes 10% and adds detention/layover", () => {
    const r = computePaystub({ driver: colibri, week: weekInfo("2026-12-09"), loads: [{ loadNumber: "A1", rate: toCents(2500), detention: toCents(150) }, { loadNumber: "A2", rate: toCents(1800.5), layover: toCents(250) }] });
    expect(r.gross).toBe(430050);
    expect(r.deductions).toHaveLength(1);
    expect(r.deductions[0].amount).toBe(43005);
    expect(r.addTotal).toBe(40000);
    expect(fmt(r.net)).toBe("$4,270.45");
    expect(r.blockers).toEqual([]);
  });
  it("adds Colibri ELD charges the first week of the month", () => {
    const r = computePaystub({ driver: colibri, week: weekInfo("2026-12-01"), loads: [{ loadNumber: "A", rate: 100000 }] });
    expect(r.deductions.map((d) => d.label)).toEqual(["Colibri Trans Inc (10%)", "ELD Monthly", "ELD Assist", "Prepass"]);
    expect(r.dedTotal).toBe(10000 + 2500 + 1500 + 1765);
  });
  it("asks for insurance in the last week and blocks until entered", () => {
    const wk = weekInfo("2026-11-24");
    const r = computePaystub({ driver: colibri, week: wk, loads: [{ loadNumber: "A", rate: 100000 }] });
    expect(r.blockers[0]).toContain("Insurance (November)");
    const r2 = computePaystub({ driver: colibri, week: wk, loads: [{ loadNumber: "A", rate: 100000 }], insurance: 53500 });
    expect(r2.blockers).toEqual([]);
    expect(r2.dedTotal).toBe(10000 + 53500);
    const r3 = computePaystub({ driver: colibri, week: wk, loads: [{ loadNumber: "A", rate: 100000 }], insurance: null });
    expect(r3.dedTotal).toBe(10000);
  });
  it("Gaifulin: DAT last week, fuel weekly, waits for fuel file", () => {
    const r = computePaystub({ driver: gaifulin, week: weekInfo("2026-11-24"), loads: [{ loadNumber: "P", rate: 200000 }], insurance: 40000 });
    expect(r.deductions.map((d) => d.key)).toEqual(["company10", "dat", "fuel", "insurance"]);
    expect(r.blockers).toHaveLength(1);
    const r2 = computePaystub({ driver: gaifulin, week: weekInfo("2026-12-09"), loads: [{ loadNumber: "P", rate: 200000 }], fuel: 124050 });
    expect(r2.dedTotal).toBe(20000 + 124050);
    expect(r2.blockers).toEqual([]);
  });
  it("applies review changes", () => {
    const r = computePaystub({
      driver: colibri, week: weekInfo("2026-12-09"), loads: [{ loadNumber: "A", rate: 100000 }],
      adjustments: [{ type: "add", description: "Lumper", amount: 5000 }, { type: "ded", description: "Cash advance", amount: 20000 }, { type: "fix", lineKey: "company10", amount: 9000 }],
    });
    expect(r.addTotal).toBe(5000);
    expect(r.dedTotal).toBe(9000 + 20000);
    expect(r.net).toBe(100000 + 5000 - 29000);
  });
  it("refuses owners", () => {
    expect(() => computePaystub({ driver: { ...colibri, isOwner: true }, week: weekInfo("2026-12-09"), loads: [] })).toThrow();
  });
});

import { rtsReportFileName } from "../src/lib/rts";
describe("rts report names", () => {
  it("matches Denis's naming", () => {
    expect(rtsReportFileName("2026-11-03", 0)).toBe("RTS 11-3.pdf");
    expect(rtsReportFileName("2026-11-25", 2)).toBe("RTS 11-25(2).pdf");
  });
});
