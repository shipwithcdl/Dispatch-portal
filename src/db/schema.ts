import { boolean, date, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

// Money columns are whole cents (integer). Dates are YYYY-MM-DD.

export const companies = pgTable("companies", {
  id: text("id").primaryKey(), // "colibri" | "partner"
  name: text("name").notNull(),
  addr1: text("addr1").notNull(),
  addr2: text("addr2").notNull(),
  color: text("color").notNull(),
  /** folder under D:\Safety and Compliance */
  folderName: text("folder_name").notNull(),
  paystubFrom: text("paystub_from").notNull(),
  paystubTo: text("paystub_to").notNull(),
  rtsReportFolder: text("rts_report_folder").notNull(),
  /** next RTS invoice number to use */
  nextInvoiceNumber: integer("next_invoice_number").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"admin" | "viewer">().notNull(),
  /** null = all companies (admin); otherwise the only company this user can see */
  companyScope: text("company_scope").references(() => companies.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const drivers = pgTable("drivers", {
  id: text("id").primaryKey(), // slug, e.g. "dremza"
  companyId: text("company_id").notNull().references(() => companies.id),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  isOwner: boolean("is_owner").notNull().default(false),
  businessName: text("business_name"),
  phone: text("phone"),
  hometown: text("hometown"),
  truckNumber: text("truck_number"),
  trailerNumber: text("trailer_number"),
  vin: text("vin"),
  usCitizen: boolean("us_citizen"),
  twic: boolean("twic"),
  /** folder name under <Company>\Drivers */
  folderName: text("folder_name").notNull(),
  ratesFolderName: text("rates_folder_name").notNull().default("Rates and BOLs"),
  /** email labels / Outlook categories that mark this driver's rate cons */
  labels: jsonb("labels").$type<{ mailbox: string; label: string }[]>().notNull().default([]),
  hasDat: boolean("has_dat").notNull().default(false),
  hasFuel: boolean("has_fuel").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const loads = pgTable("loads", {
  id: serial("id").primaryKey(),
  driverId: text("driver_id").notNull().references(() => drivers.id),
  puDate: date("pu_date", { mode: "string" }).notNull(),
  puCity: text("pu_city").notNull(),
  puState: text("pu_state").notNull(),
  dropDate: date("drop_date", { mode: "string" }),
  dropCity: text("drop_city").notNull(),
  dropState: text("drop_state").notNull(),
  broker: text("broker"),
  loadNumber: text("load_number").notNull(),
  poNumber: text("po_number"),
  proNumber: text("pro_number"),
  orderNumber: text("order_number"),
  rate: integer("rate").notNull(),
  detention: integer("detention"),
  layover: integer("layover"),
  rateConFile: text("rate_con_file"),
  bolFile: text("bol_file"),
  /** BOL copy for RTS upload, compressed under 20 MB when needed (storage key) */
  bolRtsKey: text("bol_rts_key"),
  sourceMailbox: text("source_mailbox"),
  sourceMessageId: text("source_message_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("loads_driver_number").on(t.driverId, t.loadNumber)]);

/** Monthly ELD charges for Colibri drivers, from Dzmitry's Sharp ELD invoice email. */
export const eldCharges = pgTable("eld_charges", {
  id: serial("id").primaryKey(),
  driverId: text("driver_id").notNull().references(() => drivers.id),
  month: text("month").notNull(), // YYYY-MM
  eldAssist: integer("eld_assist").notNull(),
}, (t) => [uniqueIndex("eld_driver_month").on(t.driverId, t.month)]);

/** Insurance per driver per month, entered by Denis in the last week of the month. null amount = none this month. */
export const insurance = pgTable("insurance", {
  id: serial("id").primaryKey(),
  driverId: text("driver_id").notNull().references(() => drivers.id),
  month: text("month").notNull(),
  amount: integer("amount"),
}, (t) => [uniqueIndex("ins_driver_month").on(t.driverId, t.month)]);

/** Weekly fuel for Gaifulin from Aleksandr Erobkin's email. */
export const fuel = pgTable("fuel", {
  id: serial("id").primaryKey(),
  driverId: text("driver_id").notNull().references(() => drivers.id),
  weekStart: date("week_start", { mode: "string" }).notNull(),
  amount: integer("amount").notNull(),
  sourceMessageId: text("source_message_id"),
}, (t) => [uniqueIndex("fuel_driver_week").on(t.driverId, t.weekStart)]);

export const paystubs = pgTable("paystubs", {
  id: serial("id").primaryKey(),
  driverId: text("driver_id").notNull().references(() => drivers.id),
  weekStart: date("week_start", { mode: "string" }).notNull(),
  version: integer("version").notNull().default(1),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
  savedPath: text("saved_path"),
  emailedAt: timestamp("emailed_at", { withTimezone: true }),
  /** totals as emailed, for history */
  snapshot: jsonb("snapshot"),
}, (t) => [uniqueIndex("paystub_driver_week").on(t.driverId, t.weekStart)]);

export const paystubAdjustments = pgTable("paystub_adjustments", {
  id: serial("id").primaryKey(),
  paystubId: integer("paystub_id").notNull().references(() => paystubs.id, { onDelete: "cascade" }),
  type: text("type").$type<"add" | "ded" | "fix">().notNull(),
  description: text("description"),
  lineKey: text("line_key"),
  amount: integer("amount").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  loadId: integer("load_id").notNull().unique().references(() => loads.id),
  companyId: text("company_id").notNull().references(() => companies.id),
  invoiceNumber: integer("invoice_number").notNull(),
  preparedAt: timestamp("prepared_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  submittedSource: text("submitted_source").$type<"rts" | "manual">(),
}, (t) => [uniqueIndex("invoice_company_number").on(t.companyId, t.invoiceNumber)]);

export const rtsReports = pgTable("rts_reports", {
  id: serial("id").primaryKey(),
  companyId: text("company_id").notNull().references(() => companies.id),
  purchaseDate: date("purchase_date", { mode: "string" }).notNull(),
  seq: integer("seq").notNull().default(0), // 0 = only one that day, else 1, 2...
  invoiceCount: integer("invoice_count"),
  amount: integer("amount"),
  fileName: text("file_name").notNull(),
  storageKey: text("storage_key"),
  downloadedAt: timestamp("downloaded_at", { withTimezone: true }),
  emailedAt: timestamp("emailed_at", { withTimezone: true }),
}, (t) => [uniqueIndex("rts_report_unique").on(t.companyId, t.purchaseDate, t.seq)]);

export const mailboxes = pgTable("mailboxes", {
  id: serial("id").primaryKey(),
  address: text("address").notNull().unique(),
  provider: text("provider").$type<"google" | "microsoft">().notNull(),
  purpose: text("purpose").notNull(),
  connected: boolean("connected").notNull().default(false),
  lastScanAt: timestamp("last_scan_at", { withTimezone: true }),
});

/** Files waiting for the laptop helper to save them to the flash drive. */
export const fileQueue = pgTable("file_queue", {
  id: serial("id").primaryKey(),
  /** full Windows path on the flash drive */
  targetPath: text("target_path").notNull(),
  /** storage key of the file in cloud storage */
  storageKey: text("storage_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  savedAt: timestamp("saved_at", { withTimezone: true }),
  error: text("error"),
});

export const activity = pgTable("activity", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").references(() => users.id),
  action: text("action").notNull(),
  detail: jsonb("detail"),
});

/** Emails/attachments already processed by the scan, so nothing is read twice. */
export const mailSeen = pgTable("mail_seen", {
  id: serial("id").primaryKey(),
  mailbox: text("mailbox").notNull(),
  messageId: text("message_id").notNull(),
  attachment: text("attachment").notNull().default(""),
  result: text("result"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("mail_seen_unique").on(t.mailbox, t.messageId, t.attachment)]);
