import { and, desc, gte, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth/access";
import { companiesFor, driversFor } from "@/lib/data";
import { fmt } from "@/lib/money";
import { addDays, shortDate } from "@/lib/weeks";
import { InvoiceButtons, ReportButtons, UploadReport } from "./buttons";

const et = (d: Date | null) => (d ? d.toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : null);

export default async function Invoices({ searchParams }: { searchParams: Promise<{ co?: string }> }) {
  const u = await requireUser();
  const admin = u.role === "admin";
  const companies = await companiesFor(u);
  const sp = await searchParams;
  const co = admin && sp.co && companies.some((c) => c.id === sp.co) ? sp.co : admin ? "all" : companies[0]?.id;
  const shown = companies.filter((c) => co === "all" || c.id === co);
  const drivers = (await driversFor(u)).filter((d) => shown.some((c) => c.id === d.companyId));
  const since = addDays(new Date().toISOString().slice(0, 10), -45);
  const loads = drivers.length ? await db.select().from(schema.loads).where(and(inArray(schema.loads.driverId, drivers.map((d) => d.id)), gte(schema.loads.puDate, since))).orderBy(desc(schema.loads.puDate)) : [];
  const invs = loads.length ? await db.select().from(schema.invoices).where(inArray(schema.invoices.loadId, loads.map((l) => l.id))) : [];
  const reports = shown.length ? await db.select().from(schema.rtsReports).where(inArray(schema.rtsReports.companyId, shown.map((c) => c.id))).orderBy(desc(schema.rtsReports.purchaseDate), desc(schema.rtsReports.seq)).limit(60) : [];

  const rows = loads.map((l) => ({ l, d: drivers.find((d) => d.id === l.driverId)!, inv: invs.find((i) => i.loadId === l.id) }));
  const nNone = rows.filter((r) => !r.inv).length, nPrep = rows.filter((r) => r.inv && !r.inv.submittedAt).length, nSub = rows.filter((r) => r.inv?.submittedAt).length;

  return (
    <main className="wrap">
      <div className="row between">
        <div>
          <h2 style={{ fontSize: 28 }}>RTS invoices</h2>
          <div className="muted small" style={{ marginTop: 4 }}>
            {admin ? `Loads from the last 45 days. Invoice numbers continue per company (${companies.map((c) => `${c.name.split(" ")[0]} next ${c.nextInvoiceNumber}`).join(", ")}). The portal prepares, you submit in RTS.` : `${companies[0]?.name} loads only. View only.`}
          </div>
        </div>
        {admin && (
          <div className="row" style={{ gap: 6 }}>
            {[["all", "Both companies"], ...companies.map((c) => [c.id, c.name])].map(([id, label]) => (
              <a key={id} href={`/invoices?co=${id}`} className="btn btn-sm" style={co === id ? { background: "var(--text)", color: "var(--bg)" } : { background: "var(--card)", color: "var(--text)", borderColor: "var(--line2)" }}>{label}</a>
            ))}
          </div>
        )}
      </div>
      <div className="row" style={{ gap: 14 }}>
        {[["Not prepared", nNone], ["Prepared, not submitted", nPrep], ["Submitted to RTS", nSub]].map(([k, v]) => (
          <div key={k} className="card pad" style={{ flex: "1 1 220px" }}><div className="muted small">{k}</div><div style={{ fontSize: 24, fontWeight: 700 }}>{v}</div></div>
        ))}
      </div>
      <div className="banner banner-blue">Submitted dates fill in by themselves once the RTS check is connected (it only reads Purchase History, never submits). Until then, use Mark submitted.</div>
      <div className="card" style={{ overflowX: "auto" }}>
        <table className="t" style={{ minWidth: 1180 }}>
          <thead><tr><th>Invoice #</th><th>Pickup</th><th>Company</th><th>Driver</th><th>Lane</th><th>Broker</th><th>Load #</th><th style={{ textAlign: "right" }}>Rate</th><th>Invoice prepared</th><th>Submitted to RTS</th></tr></thead>
          <tbody>
            {rows.map(({ l, d, inv }) => (
              <tr key={l.id}>
                <td style={{ fontWeight: 600 }}>{inv?.invoiceNumber ?? "—"}</td>
                <td>{shortDate(l.puDate)}</td>
                <td>{companies.find((c) => c.id === d.companyId)?.name}</td>
                <td>{d.firstName} {d.lastName}</td>
                <td>{l.puCity}, {l.puState} to {l.dropCity}, {l.dropState}</td>
                <td>{l.broker ?? "—"}</td>
                <td>{l.loadNumber}</td>
                <td style={{ textAlign: "right" }}>{fmt(l.rate)}</td>
                <InvoiceButtons admin={admin} loadId={l.id} invoiceId={inv?.id ?? null} prepared={et(inv?.preparedAt ?? null)} submitted={et(inv?.submittedAt ?? null)} source={inv?.submittedSource ?? null} />
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={10} className="muted">No loads in the last 45 days yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <h3 style={{ fontSize: 20 }}>RTS purchase reports</h3>
          <div className="muted small" style={{ marginTop: 4 }}>{admin ? "Download saves the report to the company folder. Email sends it (Colibri to Dzmitry Ninartovich, Partnerbc to Aleksandr Erobkin). Red = not done yet, green = done." : "View only."}</div>
        </div>
        {admin && <UploadReport companies={companies.map((c) => ({ id: c.id, name: c.name }))} />}
        {shown.map((c) => {
          const rs = reports.filter((r) => r.companyId === c.id);
          return (
            <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <b>{c.name}</b>
              <div className="muted small">Saved to {c.rtsReportFolder} · Emailed from {c.paystubFrom} to {c.paystubTo}</div>
              <table className="t">
                <thead><tr><th>RTS purchase date</th><th>File</th><th>Download</th><th>Email</th></tr></thead>
                <tbody>
                  {rs.map((r) => (
                    <tr key={r.id}><td>{shortDate(r.purchaseDate)}/{r.purchaseDate.slice(0, 4)}</td><td>{r.fileName}</td>
                      <ReportButtons admin={admin} id={r.id} downloaded={et(r.downloadedAt)} emailed={et(r.emailedAt)} /></tr>
                  ))}
                  {!rs.length && <tr><td colSpan={4} className="muted">No reports yet.</td></tr>}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </main>
  );
}
