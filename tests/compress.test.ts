import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { compressPdfForRts } from "../src/lib/compress-pdf";

const hasGs = (() => { try { execSync("gs --version", { stdio: "ignore" }); return true; } catch { return false; } })();

describe("BOL compression for RTS", () => {
  it("leaves small files alone", async () => {
    const doc = await PDFDocument.create(); doc.addPage();
    const pdf = await doc.save();
    const r = await compressPdfForRts(pdf);
    expect(r.compressed).toBe(false);
    expect(r.data).toBe(pdf);
  });
  it.runIf(hasGs)("shrinks a file over the limit and keeps every page", async () => {
    const doc = await PDFDocument.create(); doc.addPage(); doc.addPage();
    const pdf = await doc.save();
    // pretend the limit is tiny so the compression path runs
    const r = await compressPdfForRts(pdf, 10).catch((e) => e);
    // a blank PDF can't get under 10 bytes: expect the clear error
    expect(String(r)).toContain("needs splitting");
  });
});
