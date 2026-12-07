import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { envKey } from "./mailer";
import { readRateCon, RateCon } from "./ratecon";
import { putFile } from "./storage";
import { compressPdfForRts } from "./compress-pdf";
import { toCents } from "./money";
import { DRIVE_ROOT } from "./data";
import { monthYearFolder, addDays } from "./weeks";

// Reads the Google mailboxes over IMAP (Gmail labels show up as folders).
// For each driver label: PDFs are read, rate cons become loads, files are queued for the flash drive.
// The shared "BOL" label: BOLs are matched to loads by load number.

type Driver = typeof schema.drivers.$inferSelect;
type Company = typeof schema.companies.$inferSelect;

export interface ScanReport { mailbox: string; loadsAdded: number; bolsMatched: number; skipped: number; errors: string[] }

function rateFileBase(d: Driver, r: { puDate: string; puState: string; dropState: string; loadNumber: string }) {
  const md = `${Number(r.puDate.slice(5, 7))}.${Number(r.puDate.slice(8, 10))}`;
  return `${md} ${d.firstName} ${r.puState}-${r.dropState} ${r.loadNumber}`.replace(/[\\/:*?"<>|]/g, "-");
}

function ratesFolder(c: Company, d: Driver, puDate: string) {
  return `${DRIVE_ROOT}\\${c.folderName}\\Drivers\\${d.folderName}\\${d.ratesFolderName}\\${monthYearFolder(puDate)}`;
}

async function seen(mailbox: string, messageId: string, attachment: string) {
  const [r] = await db.select().from(schema.mailSeen).where(and(eq(schema.mailSeen.mailbox, mailbox), eq(schema.mailSeen.messageId, messageId), eq(schema.mailSeen.attachment, attachment))).limit(1);
  return !!r;
}

async function markSeen(mailbox: string, messageId: string, attachment: string, result: string) {
  await db.insert(schema.mailSeen).values({ mailbox, messageId, attachment, result }).onConflictDoNothing();
}

async function saveRateCon(mailbox: string, messageId: string, d: Driver, c: Company, rc: RateCon, pdf: Uint8Array): Promise<string> {
  if (!rc.loadNumber || !rc.pickupDate || !rc.pickupCity || !rc.pickupState || !rc.dropCity || !rc.dropState || rc.totalRate == null) return "missing fields";
  const r = { puDate: rc.pickupDate, puState: rc.pickupState.toUpperCase(), dropState: rc.dropState.toUpperCase(), loadNumber: rc.loadNumber };
  const base = rateFileBase(d, r);
  const target = `${ratesFolder(c, d, r.puDate)}\\${base}.pdf`;
  const key = `ratecons/${d.id}/${base}-${Date.now()}.pdf`;
  await putFile(key, pdf);
  const inserted = await db.insert(schema.loads).values({
    driverId: d.id, puDate: r.puDate, puCity: rc.pickupCity, puState: r.puState, dropDate: rc.dropDate, dropCity: rc.dropCity, dropState: r.dropState,
    broker: rc.broker, loadNumber: r.loadNumber, poNumber: rc.poNumber, proNumber: rc.proNumber, orderNumber: rc.orderNumber,
    rate: toCents(rc.totalRate), rateConFile: target, sourceMailbox: mailbox, sourceMessageId: messageId,
  }).onConflictDoNothing().returning();
  // a revised rate con for a load we already have: keep the load as is (Denis edits by hand), still save the file
  await db.insert(schema.fileQueue).values({ targetPath: target, storageKey: key });
  return inserted.length ? "load added" : "load already existed";
}

async function saveBol(c: Company[], drivers: Driver[], rc: RateCon, pdf: Uint8Array): Promise<string> {
  const nums = [rc.loadNumber, rc.poNumber, rc.proNumber, rc.orderNumber].filter(Boolean) as string[];
  for (const n of nums) {
    const [l] = await db.select().from(schema.loads).where(eq(schema.loads.loadNumber, n)).limit(1);
    if (!l) continue;
    const d = drivers.find((x) => x.id === l.driverId); if (!d) continue;
    const co = c.find((x) => x.id === d.companyId)!;
    const base = rateFileBase(d, { puDate: l.puDate, puState: l.puState, dropState: l.dropState, loadNumber: l.loadNumber });
    const target = `${ratesFolder(co, d, l.puDate)}\\${base} BOL.pdf`;
    const key = `bols/${d.id}/${base}-${Date.now()}.pdf`;
    await putFile(key, pdf); // original goes to the flash drive
    const rts = await compressPdfForRts(pdf); // RTS copy, under 20 MB
    const rtsKey = rts.compressed ? await putFile(`bols/${d.id}/${base}-rts-${Date.now()}.pdf`, rts.data) : key;
    await db.update(schema.loads).set({ bolFile: target, bolRtsKey: rtsKey }).where(eq(schema.loads.id, l.id));
    await db.insert(schema.fileQueue).values({ targetPath: target, storageKey: key });
    return "bol matched";
  }
  return "bol not matched";
}

export async function scanMailbox(address: string, sinceDays = 14): Promise<ScanReport> {
  const report: ScanReport = { mailbox: address, loadsAdded: 0, bolsMatched: 0, skipped: 0, errors: [] };
  const pass = process.env[envKey(address)];
  if (!pass) { report.errors.push("not connected (no app password)"); return report; }
  const companies = await db.select().from(schema.companies);
  const drivers = await db.select().from(schema.drivers);
  const folders: { path: string; driver?: Driver; bol?: boolean }[] = [];
  for (const d of drivers) for (const l of d.labels) if (l.mailbox === address) folders.push({ path: l.label, driver: d });
  folders.push({ path: "BOL", bol: true });

  const imap = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user: address, pass }, logger: false });
  await imap.connect();
  try {
    const exists = new Set((await imap.list()).map((m) => m.path));
    for (const f of folders) {
      if (!exists.has(f.path)) continue;
      const lock = await imap.getMailboxLock(f.path, { readOnly: true }); // read-only: never changes the mailbox
      try {
        const uids = await imap.search({ since: new Date(addDays(new Date().toISOString().slice(0, 10), -sinceDays)) }, { uid: true });
        for (const uid of uids || []) {
          const msg = await imap.fetchOne(String(uid), { source: true }, { uid: true });
          if (!msg || !msg.source) continue;
          const mail = await simpleParser(msg.source);
          const messageId = mail.messageId ?? `${f.path}:${uid}`;
          const pdfs = mail.attachments.filter((a) => a.contentType === "application/pdf" || a.filename?.toLowerCase().endsWith(".pdf"));
          for (const a of pdfs) {
            const name = a.filename ?? "attachment.pdf";
            if (await seen(address, messageId, name)) continue;
            try {
              const rc = await readRateCon(new Uint8Array(a.content), `subject "${mail.subject ?? ""}", label "${f.path}"`);
              let result = "unreadable";
              if (rc && f.bol) {
                result = await saveBol(companies, drivers, rc, new Uint8Array(a.content));
                if (result === "bol matched") report.bolsMatched++;
                else { report.skipped++; continue; } // not matched yet: try again next scan once the rate con is in
              } else if (rc && f.driver && rc.documentType === "rate_confirmation") {
                const co = companies.find((c) => c.id === f.driver!.companyId)!;
                result = await saveRateCon(address, messageId, f.driver, co, rc, new Uint8Array(a.content));
                if (result === "load added") report.loadsAdded++;
              } else if (rc && f.driver && rc.documentType === "bol") {
                result = await saveBol(companies, drivers, rc, new Uint8Array(a.content));
                if (result === "bol matched") report.bolsMatched++;
                else { report.skipped++; continue; }
              } else report.skipped++;
              await markSeen(address, messageId, name, result);
            } catch (e) {
              report.errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
            }
          }
        }
      } finally {
        lock.release();
      }
    }
  } finally {
    await imap.logout().catch(() => {});
  }
  await db.update(schema.mailboxes).set({ lastScanAt: new Date(), connected: true }).where(eq(schema.mailboxes.address, address));
  return report;
}

export async function scanAll(): Promise<ScanReport[]> {
  const boxes = await db.select().from(schema.mailboxes);
  const out: ScanReport[] = [];
  for (const b of boxes) {
    if (b.provider !== "google") { out.push({ mailbox: b.address, loadsAdded: 0, bolsMatched: 0, skipped: 0, errors: ["Outlook reading not built yet"] }); continue; }
    try { out.push(await scanMailbox(b.address)); }
    catch (e) { out.push({ mailbox: b.address, loadsAdded: 0, bolsMatched: 0, skipped: 0, errors: [e instanceof Error ? e.message : String(e)] }); }
  }
  await db.insert(schema.activity).values({ action: "mail.scan", detail: out });
  return out;
}
