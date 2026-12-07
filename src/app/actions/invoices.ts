"use server";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth/access";
import { getFile, putFile } from "@/lib/storage";
import { sendMail } from "@/lib/mailer";
import { rtsReportFileName } from "@/lib/rts";

/** Gives the load the next invoice number for its company and records the prepared date. Never submits anything. */
export async function prepareInvoice(loadId: number) {
  const u = await requireAdmin();
  await db.transaction(async (tx) => {
    const [l] = await tx.select({ id: schema.loads.id, companyId: schema.drivers.companyId }).from(schema.loads)
      .innerJoin(schema.drivers, eq(schema.drivers.id, schema.loads.driverId)).where(eq(schema.loads.id, loadId)).limit(1);
    if (!l) throw new Error("Load not found");
    const [existing] = await tx.select().from(schema.invoices).where(eq(schema.invoices.loadId, loadId)).limit(1);
    if (existing) return;
    const [c] = await tx.update(schema.companies).set({ nextInvoiceNumber: sql`${schema.companies.nextInvoiceNumber} + 1` })
      .where(eq(schema.companies.id, l.companyId)).returning();
    await tx.insert(schema.invoices).values({ loadId, companyId: l.companyId, invoiceNumber: c.nextInvoiceNumber - 1 });
  });
  await db.insert(schema.activity).values({ userId: u.id, action: "invoice.prepare", detail: { loadId } });
  revalidatePath("/invoices");
}

export async function markSubmitted(invoiceId: number) {
  const u = await requireAdmin();
  await db.update(schema.invoices).set({ submittedAt: new Date(), submittedSource: "manual" })
    .where(and(eq(schema.invoices.id, invoiceId), sql`${schema.invoices.submittedAt} is null`));
  await db.insert(schema.activity).values({ userId: u.id, action: "invoice.submitted.manual", detail: { invoiceId } });
  revalidatePath("/invoices");
}

/** Until the RTS download runs on its own: upload the purchase report PDF by hand. */
export async function uploadRtsReport(_prev: string | undefined, f: FormData): Promise<string | undefined> {
  const u = await requireAdmin();
  const companyId = String(f.get("companyId"));
  const date = String(f.get("purchaseDate"));
  const file = f.get("file");
  if (!["colibri", "partner"].includes(companyId)) return "Pick the company.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Pick the RTS purchase date.";
  if (!(file instanceof File) || file.size === 0) return "Choose the PDF.";
  if (file.size > 20_000_000) return "That file is too big.";
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 4)) !== "%PDF") return "That isn't a PDF.";

  const [company] = await db.select().from(schema.companies).where(eq(schema.companies.id, companyId)).limit(1);
  const sameDay = await db.select().from(schema.rtsReports).where(and(eq(schema.rtsReports.companyId, companyId), eq(schema.rtsReports.purchaseDate, date)));
  // first report of the day: "RTS 11-25.pdf"; when a second arrives, numbering (1), (2) starts
  let seq = 0;
  if (sameDay.length) {
    seq = sameDay.length + 1;
    const first = sameDay.find((r) => r.seq === 0);
    if (first) {
      const renamed = rtsReportFileName(date, 1);
      await db.update(schema.rtsReports).set({ seq: 1, fileName: renamed }).where(eq(schema.rtsReports.id, first.id));
      seq = 2;
    }
  }
  const fileName = rtsReportFileName(date, seq);
  const key = `rts/${companyId}/${date}-${seq}-${Date.now()}.pdf`;
  await putFile(key, bytes);
  const [r] = await db.insert(schema.rtsReports).values({ companyId, purchaseDate: date, seq, fileName, storageKey: key, downloadedAt: new Date() }).returning();
  await db.insert(schema.fileQueue).values({ targetPath: `${company.rtsReportFolder}\\${fileName}`, storageKey: key });
  await db.insert(schema.activity).values({ userId: u.id, action: "rts.report.upload", detail: { id: r.id, fileName, storageKey: key } });
  revalidatePath("/invoices");
  return "ok";
}

export async function emailRtsReport(reportId: number): Promise<string | undefined> {
  const u = await requireAdmin();
  const [r] = await db.select().from(schema.rtsReports).where(eq(schema.rtsReports.id, reportId)).limit(1);
  if (!r) return "Report not found.";
  if (r.emailedAt) return "Already emailed.";
  const [company] = await db.select().from(schema.companies).where(eq(schema.companies.id, r.companyId)).limit(1);
  const key = r.storageKey;
  if (!key) return "The report file is missing. Download it again.";
  try {
    await sendMail({ from: company.paystubFrom, to: company.paystubTo, subject: `RTS purchase report ${r.fileName.replace(".pdf", "")} - ${company.name}`, text: `RTS purchase report for ${company.name} attached.`, attachments: [{ filename: r.fileName, content: await getFile(key) }] });
  } catch (e) {
    return "Email failed: " + (e instanceof Error ? e.message : String(e));
  }
  await db.update(schema.rtsReports).set({ emailedAt: new Date() }).where(eq(schema.rtsReports.id, r.id));
  await db.insert(schema.activity).values({ userId: u.id, action: "rts.report.email", detail: { id: r.id, to: company.paystubTo } });
  revalidatePath("/invoices");
  return undefined;
}
