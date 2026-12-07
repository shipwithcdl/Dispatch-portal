# Dispatch Portal

Private web portal for **Colibri Trans Inc** and **Partnerbc LLC**: weekly load schedule, driver paystubs
(review, change, email), RTS invoice tracking, RTS purchase reports, and saving paperwork to the flash drive.

## Who can do what
- **Denis (admin):** both companies, edits everything, generates and emails paystubs.
- **Viewers:** Partnerbc LLC only, view only (schedule, driver info, paystubs already generated, RTS invoices).
  Enforced on the server for every page and action.

## Pay rules (see `src/lib/paystub.ts`, tested in `tests/`)
- Week = Monday-Sunday by **pickup date**; a week belongs to the month of its Sunday.
- Company 10% on gross. Additions: detention, layover, manual additions.
- Colibri, first week of month: ELD Monthly $25, ELD Assist (from Sharp ELD invoice), Prepass $17.65.
- Last week of month: insurance (entered by Denis per driver); Gaifulin DAT load board $65.
- Gaifulin: weekly fuel from Aleksandr Erobkin's email. Owners (Ninartovich, Erobkin) get no paystub.

## Run locally
```bash
npm install
cp .env.example .env.local   # fill SESSION_SECRET at least
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' npm run db:seed
npm run dev
```
Local development uses an embedded database in `.data/` (no server needed).

## Hosting (to be decided)
Needs: Node.js host, PostgreSQL (`DATABASE_URL`), private file storage (swap `src/lib/storage.ts`),
Ghostscript (`gs`) installed for BOL compression,
and a scheduler calling `GET /api/cron/scan` with `Authorization: Bearer $CRON_SECRET` at 9:00 AM ET on weekdays.

## Pieces
- `src/app/(portal)` pages, `src/app/actions` server actions (all changes go through `requireAdmin`)
- `src/lib/mail-scan.ts` reads Gmail labels over IMAP (read-only), `src/lib/ratecon.ts` reads rate cons/BOLs with Claude
- `src/lib/compress-pdf.ts` shrinks BOLs under RTS's 20 MB limit (original kept on the flash drive; `scripts/compress-bol.ts` for one file)
- `helper/` the laptop program that saves files to `D:\Safety and Compliance` (never deletes)

## Not built yet
- Reading dispatchpartner@outlook.com (Outlook categories, needs Microsoft sign-in)
- Fuel file and Sharp ELD invoice reading (need sample emails)
- RTS automation (prepare invoice in RTS, check Purchase History, download purchase reports)
