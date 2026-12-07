import "server-only";
import { db, schema } from "@/db";
import type { StubView } from "./data";
import { renderPaystubPdf } from "./paystub-pdf";
import { putFile } from "./storage";
import { sendMail } from "./mailer";
import { shortDate } from "./weeks";

export async function stubPdf(v: StubView): Promise<Uint8Array> {
  return renderPaystubPdf({
    companyName: v.company.name, addr1: v.company.addr1, addr2: v.company.addr2,
    driverName: `${v.driver.firstName} ${v.driver.lastName}`, businessName: v.driver.businessName,
    weekStart: v.week.start, weekEnd: v.week.end,
    loads: v.loads.map((l) => ({ puDate: l.puDate, pu: `${l.puCity}, ${l.puState}`, dropDate: l.dropDate, drop: `${l.dropCity}, ${l.dropState}`, broker: l.broker, loadNumber: l.loadNumber, rate: l.rate })),
    result: v.result,
  });
}

export function stubFileName(v: StubView) {
  return v.savedPath.split("\\").pop()!;
}

/** Store the PDF and queue it for the laptop helper to save on the flash drive. Returns the flash drive path. */
export async function queuePaystubFile(v: StubView): Promise<string> {
  const pdf = await stubPdf(v);
  const key = `paystubs/${v.driver.id}/${v.week.start}-v${v.paystub?.version ?? 1}-${Date.now()}.pdf`;
  await putFile(key, pdf);
  await db.insert(schema.fileQueue).values({ targetPath: v.savedPath, storageKey: key });
  return v.savedPath;
}

export async function sendPaystubEmail(v: StubView) {
  const pdf = await stubPdf(v);
  const name = `${v.driver.firstName} ${v.driver.lastName}`;
  await sendMail({
    from: v.company.paystubFrom,
    to: v.company.paystubTo,
    subject: `Paystub ${name} ${shortDate(v.week.start)}-${shortDate(v.week.end)}`,
    text: `Paystub for ${name}, ${v.company.name}, week ${shortDate(v.week.start)} - ${shortDate(v.week.end)}/${v.week.end.slice(0, 4)}.\n\nPDF attached.`,
    attachments: [{ filename: stubFileName(v), content: pdf }],
  });
}
