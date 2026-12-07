CREATE TABLE "activity" (
	"id" serial PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" integer,
	"action" text NOT NULL,
	"detail" jsonb
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"addr1" text NOT NULL,
	"addr2" text NOT NULL,
	"color" text NOT NULL,
	"folder_name" text NOT NULL,
	"paystub_from" text NOT NULL,
	"paystub_to" text NOT NULL,
	"rts_report_folder" text NOT NULL,
	"next_invoice_number" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drivers" (
	"id" text PRIMARY KEY NOT NULL,
	"company_id" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"is_owner" boolean DEFAULT false NOT NULL,
	"business_name" text,
	"phone" text,
	"hometown" text,
	"truck_number" text,
	"trailer_number" text,
	"vin" text,
	"us_citizen" boolean,
	"twic" boolean,
	"folder_name" text NOT NULL,
	"rates_folder_name" text DEFAULT 'Rates and BOLs' NOT NULL,
	"labels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"has_dat" boolean DEFAULT false NOT NULL,
	"has_fuel" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eld_charges" (
	"id" serial PRIMARY KEY NOT NULL,
	"driver_id" text NOT NULL,
	"month" text NOT NULL,
	"eld_assist" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "file_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"target_path" text NOT NULL,
	"storage_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"saved_at" timestamp with time zone,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "fuel" (
	"id" serial PRIMARY KEY NOT NULL,
	"driver_id" text NOT NULL,
	"week_start" date NOT NULL,
	"amount" integer NOT NULL,
	"source_message_id" text
);
--> statement-breakpoint
CREATE TABLE "insurance" (
	"id" serial PRIMARY KEY NOT NULL,
	"driver_id" text NOT NULL,
	"month" text NOT NULL,
	"amount" integer
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"load_id" integer NOT NULL,
	"company_id" text NOT NULL,
	"invoice_number" integer NOT NULL,
	"prepared_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	"submitted_source" text,
	CONSTRAINT "invoices_load_id_unique" UNIQUE("load_id")
);
--> statement-breakpoint
CREATE TABLE "loads" (
	"id" serial PRIMARY KEY NOT NULL,
	"driver_id" text NOT NULL,
	"pu_date" date NOT NULL,
	"pu_city" text NOT NULL,
	"pu_state" text NOT NULL,
	"drop_date" date,
	"drop_city" text NOT NULL,
	"drop_state" text NOT NULL,
	"broker" text,
	"load_number" text NOT NULL,
	"po_number" text,
	"pro_number" text,
	"order_number" text,
	"rate" integer NOT NULL,
	"detention" integer,
	"layover" integer,
	"rate_con_file" text,
	"bol_file" text,
	"bol_rts_key" text,
	"source_mailbox" text,
	"source_message_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mail_seen" (
	"id" serial PRIMARY KEY NOT NULL,
	"mailbox" text NOT NULL,
	"message_id" text NOT NULL,
	"attachment" text DEFAULT '' NOT NULL,
	"result" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mailboxes" (
	"id" serial PRIMARY KEY NOT NULL,
	"address" text NOT NULL,
	"provider" text NOT NULL,
	"purpose" text NOT NULL,
	"connected" boolean DEFAULT false NOT NULL,
	"last_scan_at" timestamp with time zone,
	CONSTRAINT "mailboxes_address_unique" UNIQUE("address")
);
--> statement-breakpoint
CREATE TABLE "paystub_adjustments" (
	"id" serial PRIMARY KEY NOT NULL,
	"paystub_id" integer NOT NULL,
	"type" text NOT NULL,
	"description" text,
	"line_key" text,
	"amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paystubs" (
	"id" serial PRIMARY KEY NOT NULL,
	"driver_id" text NOT NULL,
	"week_start" date NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"saved_path" text,
	"emailed_at" timestamp with time zone,
	"snapshot" jsonb
);
--> statement-breakpoint
CREATE TABLE "rts_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" text NOT NULL,
	"purchase_date" date NOT NULL,
	"seq" integer DEFAULT 0 NOT NULL,
	"invoice_count" integer,
	"amount" integer,
	"file_name" text NOT NULL,
	"storage_key" text,
	"downloaded_at" timestamp with time zone,
	"emailed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text NOT NULL,
	"company_scope" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "activity" ADD CONSTRAINT "activity_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eld_charges" ADD CONSTRAINT "eld_charges_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fuel" ADD CONSTRAINT "fuel_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance" ADD CONSTRAINT "insurance_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_load_id_loads_id_fk" FOREIGN KEY ("load_id") REFERENCES "public"."loads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loads" ADD CONSTRAINT "loads_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paystub_adjustments" ADD CONSTRAINT "paystub_adjustments_paystub_id_paystubs_id_fk" FOREIGN KEY ("paystub_id") REFERENCES "public"."paystubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paystubs" ADD CONSTRAINT "paystubs_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rts_reports" ADD CONSTRAINT "rts_reports_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_company_scope_companies_id_fk" FOREIGN KEY ("company_scope") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "eld_driver_month" ON "eld_charges" USING btree ("driver_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "fuel_driver_week" ON "fuel" USING btree ("driver_id","week_start");--> statement-breakpoint
CREATE UNIQUE INDEX "ins_driver_month" ON "insurance" USING btree ("driver_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_company_number" ON "invoices" USING btree ("company_id","invoice_number");--> statement-breakpoint
CREATE UNIQUE INDEX "loads_driver_number" ON "loads" USING btree ("driver_id","load_number");--> statement-breakpoint
CREATE UNIQUE INDEX "mail_seen_unique" ON "mail_seen" USING btree ("mailbox","message_id","attachment");--> statement-breakpoint
CREATE UNIQUE INDEX "paystub_driver_week" ON "paystubs" USING btree ("driver_id","week_start");--> statement-breakpoint
CREATE UNIQUE INDEX "rts_report_unique" ON "rts_reports" USING btree ("company_id","purchase_date","seq");