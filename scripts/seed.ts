// Creates the companies, drivers, mailboxes and the admin login.
// Safe to run more than once (existing rows are updated, nothing is deleted).
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:seed
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { openDb } from "./db";
import { companies, drivers, mailboxes, users } from "../src/db/schema";

const COMPANIES = [
  { id: "colibri", name: "Colibri Trans Inc", addr1: "10610 Lockart Rd", addr2: "Philadelphia, PA 19116", color: "#3B82F6", folderName: "Colibri Trans Inc",
    paystubFrom: "safety@colibritransinc.com", paystubTo: "dzmitryninartovich@gmail.com",
    rtsReportFolder: "D:\\Safety and Compliance\\RTS Purchase Reports-Colibri", nextInvoiceNumber: 3963, sortOrder: 1 },
  { id: "partner", name: "Partnerbc LLC", addr1: "7722 NW 124 Terrace", addr2: "Parkland, FL 33076", color: "#F97316", folderName: "Partnerbc LLC",
    paystubFrom: "safetybcllc@gmail.com", paystubTo: "aerobkin@gmail.com",
    rtsReportFolder: "D:\\Safety and Compliance\\RTS Purchase Reports-Partner", nextInvoiceNumber: 762, sortOrder: 2 },
];

const DC = "dispatchcolibri@gmail.com", SC = "safety@colibritransinc.com", PD = "partnerdispatch@gmail.com", SB = "safetybcllc@gmail.com", OL = "dispatchpartner@outlook.com";

const DRIVERS = [
  { id: "ninartovich", companyId: "colibri", firstName: "Dzmitry", lastName: "Ninartovich", isOwner: true, folderName: "Ninartovich Dzmitry", ratesFolderName: "Rate and BOLs",
    labels: [{ mailbox: DC, label: "Dzmitry Ninar#021 #04" }, { mailbox: SC, label: "Dzmitry N" }], sortOrder: 1 },
  { id: "dremza", companyId: "colibri", firstName: "Aliaksandr", lastName: "Dremza", businessName: "Aldrem Inc", folderName: "Dremza Aliaksandr",
    labels: [{ mailbox: DC, label: "Dremza truck#15" }, { mailbox: SC, label: "Aliaksandr Dremza" }], sortOrder: 2 },
  { id: "ashirov", companyId: "colibri", firstName: "Bakhtiyar", lastName: "Ashirov", businessName: "Azfar Inc", folderName: "Ashirov Bakhtyar",
    labels: [{ mailbox: DC, label: "Bakhtiyar" }, { mailbox: SC, label: "Bahtiar" }], sortOrder: 3 },
  { id: "gaifulin", companyId: "partner", firstName: "Dmitrii", lastName: "Gaifulin", businessName: "Brodsky Co LLC", folderName: "Gaifulin Dmitrii", hasDat: true, hasFuel: true,
    labels: [{ mailbox: PD, label: "Dima" }, { mailbox: SB, label: "Dima" }], sortOrder: 4 },
  { id: "miadziukha", companyId: "partner", firstName: "Viachaslau", lastName: "Miadziukha", businessName: "Meduho Logistics LLC", folderName: "Miadziukha Slava",
    labels: [{ mailbox: PD, label: "Slava" }, { mailbox: SB, label: "Slava" }], sortOrder: 5 },
  { id: "erobkin", companyId: "partner", firstName: "Aleksandr", lastName: "Erobkin", isOwner: true, folderName: "Erobkin Alex",
    labels: [{ mailbox: PD, label: "Alex 115" }, { mailbox: SB, label: "Alex" }], sortOrder: 6 },
];

const MAILBOXES = [
  { address: DC, provider: "google" as const, purpose: "Colibri rate cons and all Colibri BOLs" },
  { address: SC, provider: "google" as const, purpose: "Some Colibri rate cons, Sharp ELD invoice; sends Colibri paystubs and RTS reports" },
  { address: PD, provider: "google" as const, purpose: "Partnerbc rate cons and all Partnerbc BOLs" },
  { address: SB, provider: "google" as const, purpose: "Partnerbc rate cons, weekly fuel file; sends Partnerbc paystubs and RTS reports" },
  { address: OL, provider: "microsoft" as const, purpose: "Partnerbc rate cons (Outlook categories)" },
];

async function main() {
  const { db, close } = await openDb();
  for (const c of COMPANIES) {
    // never lower an invoice counter that has moved on
    await db.insert(companies).values(c).onConflictDoUpdate({ target: companies.id, set: { ...c, nextInvoiceNumber: sql`greatest(${companies.nextInvoiceNumber}, ${c.nextInvoiceNumber})` } });
  }
  for (const d of DRIVERS) {
    const { id, ...rest } = d;
    // only identity/config fields; phone, truck etc. are edited in the portal and left alone
    await db.insert(drivers).values(d).onConflictDoUpdate({ target: drivers.id, set: { companyId: rest.companyId, firstName: rest.firstName, lastName: rest.lastName, sortOrder: rest.sortOrder } });
    void id;
  }
  for (const m of MAILBOXES) {
    await db.insert(mailboxes).values(m).onConflictDoNothing();
  }
  const email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters");
    const passwordHash = await bcrypt.hash(password, 12);
    await db.insert(users).values({ email: email.toLowerCase(), name: process.env.ADMIN_NAME ?? "Denis", passwordHash, role: "admin" })
      .onConflictDoUpdate({ target: users.email, set: { passwordHash, role: "admin", companyScope: null } });
    console.log(`Admin login ready: ${email}`);
  } else {
    console.log("No ADMIN_EMAIL/ADMIN_PASSWORD given, skipped admin login.");
  }
  console.log("Seed done.");
  await close();
}

main().catch((e) => { console.error(e); process.exit(1); });
