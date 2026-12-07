import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { adminPage } from "@/lib/auth/access";
import { DRIVE_ROOT } from "@/lib/data";
import { senderConfigured } from "@/lib/mailer";
import ScanButton from "./scan-button";

export default async function Mailboxes() {
  await adminPage();
  const boxes = await db.select().from(schema.mailboxes).orderBy(asc(schema.mailboxes.id));
  const companies = await db.select().from(schema.companies).orderBy(asc(schema.companies.sortOrder));
  const drivers = await db.select().from(schema.drivers).orderBy(asc(schema.drivers.sortOrder));
  const queue = await db.select().from(schema.fileQueue);
  const waiting = queue.filter((q) => !q.savedAt).length;
  return (
    <main className="wrap">
      <h2 style={{ fontSize: 28 }}>Mailboxes &amp; folders</h2>
      <ScanButton />
      <div className="card" style={{ overflowX: "auto" }}>
        <table className="t">
          <thead><tr><th>Mailbox</th><th>Provider</th><th>Used for</th><th>Reading</th><th>Sending</th><th>Last scan</th></tr></thead>
          <tbody>{boxes.map((b) => (
            <tr key={b.id}><td>{b.address}</td><td>{b.provider === "google" ? "Google" : "Outlook"}</td><td style={{ whiteSpace: "normal" }}>{b.purpose}</td>
              <td>{b.connected ? <span className="pill pill-green">Connected</span> : <span className="pill pill-red">Not connected</span>}</td>
              <td>{companies.some((c) => c.paystubFrom === b.address) ? (senderConfigured(b.address) ? <span className="pill pill-green">Ready</span> : <span className="pill pill-red">Not set up</span>) : <span className="muted">—</span>}</td>
              <td>{b.lastScanAt ? b.lastScanAt.toLocaleString("en-US", { timeZone: "America/New_York" }) : "Never"}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className={`banner ${waiting ? "banner-amber" : "banner-green"}`}>Flash drive helper: {waiting ? `${waiting} file(s) waiting to be saved to the D: drive.` : "all files saved."}</div>
      <div className="card" style={{ overflowX: "auto" }}>
        <table className="t">
          <thead><tr><th>Driver</th><th>Email labels</th><th>Rate cons and BOLs folder</th><th>Paystubs folder</th></tr></thead>
          <tbody>{drivers.map((d) => {
            const c = companies.find((x) => x.id === d.companyId)!;
            const base = `${DRIVE_ROOT}\\${c.folderName}\\Drivers\\${d.folderName}`;
            return (
              <tr key={d.id}><td>{d.firstName} {d.lastName}</td><td style={{ whiteSpace: "normal" }}>{d.labels.map((l) => `"${l.label}" (${l.mailbox})`).join(", ")}</td>
                <td className="mono small">{base}\{d.ratesFolderName}\&lt;Month Year&gt;</td><td className="mono small">{d.isOwner ? "Owner, no paystubs" : `${base}\\Paystubs`}</td></tr>
            );
          })}</tbody>
        </table>
      </div>
    </main>
  );
}
