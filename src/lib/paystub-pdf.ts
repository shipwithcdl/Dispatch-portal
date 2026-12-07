import { PDFDocument, PDFFont, rgb, StandardFonts } from "pdf-lib";
import { fmt } from "./money";
import { shortDate } from "./weeks";
import type { StubResult } from "./paystub";

export interface PdfInput {
  companyName: string; addr1: string; addr2: string;
  driverName: string; businessName: string | null;
  weekStart: string; weekEnd: string;
  loads: { puDate: string; pu: string; dropDate: string | null; drop: string; broker: string | null; loadNumber: string; rate: number }[];
  result: StubResult;
}

const us = (d: string | null) => (d ? `${shortDate(d)}/${d.slice(0, 4)}` : "");

export async function renderPaystubPdf(p: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]); // US Letter
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.07, 0.09, 0.15), grey = rgb(0.35, 0.38, 0.43), line = rgb(0.8, 0.82, 0.85);
  const L = 44, R = 568;
  let y = 748;
  const text = (s: string, x: number, yy: number, size = 10, f: PDFFont = font, color = ink) => page.drawText(s, { x, y: yy, size, font: f, color });
  const right = (s: string, x: number, yy: number, size = 10, f: PDFFont = font) => text(s, x - f.widthOfTextAtSize(s, size), yy, size, f);
  const fit = (s: string, max: number, size = 9) => { let t = s; while (t && font.widthOfTextAtSize(t, size) > max) t = t.slice(0, -1); return t === s ? s : t.slice(0, -1) + "…"; };

  text(p.companyName, L, y, 15, bold); right(`Driver: ${p.driverName}`, R, y, 10, bold);
  y -= 16; text(p.addr1, L, y); if (p.businessName) right(`Company: ${p.businessName}`, R, y);
  y -= 14; text(p.addr2, L, y);
  y -= 26; text(`Pay period from: ${us(p.weekStart)}`, L, y, 10, bold); text(`To: ${us(p.weekEnd)}`, L + 220, y, 10, bold);

  y -= 24;
  const cols = [L, L + 62, L + 180, L + 242, L + 360, L + 440];
  const heads = ["PU DATE", "PICKUP", "DROP DATE", "DROP OFF", "BROKER", "LOAD #"];
  page.drawRectangle({ x: L, y: y - 5, width: R - L, height: 18, color: rgb(0.95, 0.96, 0.97) });
  heads.forEach((h, i) => text(h, cols[i] + 3, y, 8, bold, grey)); right("RATE", R - 3, y, 8, bold);
  y -= 18;
  for (const l of p.loads) {
    text(us(l.puDate), cols[0] + 3, y, 9); text(fit(l.pu, 112), cols[1] + 3, y, 9); text(us(l.dropDate), cols[2] + 3, y, 9);
    text(fit(l.drop, 112), cols[3] + 3, y, 9); text(fit(l.broker ?? "", 76), cols[4] + 3, y, 9); text(fit(l.loadNumber, 70), cols[5] + 3, y, 9);
    right(fmt(l.rate), R - 3, y, 9);
    page.drawLine({ start: { x: L, y: y - 5 }, end: { x: R, y: y - 5 }, thickness: 0.5, color: line });
    y -= 17;
    if (y < 260) break; // one page; more loads than fit is unusual for a week
  }
  if (!p.loads.length) { text("No loads this week", L + 3, y, 9, font, grey); y -= 17; }

  y -= 16;
  const top = y;
  const block = (title: string, x: number, w: number, rows: { label: string; amount: number | null; waitingFor?: string }[]) => {
    let yy = top;
    text(title, x, yy, 8, bold, grey); right("AMOUNT", x + w, yy, 8, bold);
    page.drawLine({ start: { x, y: yy - 5 }, end: { x: x + w, y: yy - 5 }, thickness: 0.8, color: line });
    yy -= 18;
    if (!rows.length) { text("None this week", x, yy, 9, font, grey); }
    for (const r of rows) { text(fit(r.label, w - 70), x, yy, 9); right(r.amount === null ? "pending" : fmt(r.amount), x + w, yy, 9); yy -= 15; }
  };
  block("ADDITIONS", L, 160, p.result.additions);
  block("DEDUCTIONS", L + 180, 180, p.result.deductions);
  const tx = L + 384;
  let ty = top;
  for (const [k, v] of [["TOTAL GROSS", p.result.gross], ["TOTAL ADDITIONS", p.result.addTotal], ["TOTAL DEDUCTIONS", p.result.dedTotal]] as const) {
    text(k, tx, ty, 9, bold); right(fmt(v), R, ty, 9); ty -= 16;
  }
  page.drawLine({ start: { x: tx, y: ty + 4 }, end: { x: R, y: ty + 4 }, thickness: 1.5, color: ink });
  ty -= 12; text("TOTAL TO DRIVER", tx, ty, 10, bold); right(fmt(p.result.net), R, ty - 2, 15, bold);

  doc.setTitle(`Paystub ${p.driverName} ${p.weekStart}`);
  doc.setProducer("Dispatch Portal");
  return doc.save();
}
