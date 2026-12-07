import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/access";
import { buildStub } from "@/lib/data";
import { senderConfigured } from "@/lib/mailer";
import { generatePaystub } from "@/app/actions/paystub";
import { shortDate } from "@/lib/weeks";
import Review from "./review";

export default async function PaystubPage({ params }: { params: Promise<{ driver: string; week: string }> }) {
  const u = await requireUser();
  const admin = u.role === "admin";
  const { driver, week } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) notFound();
  let v = await buildStub(u, driver, week);
  if (!v) notFound();
  if (!v.paystub) {
    if (!admin) notFound();
    await generatePaystub(driver, v.week.start);
    v = (await buildStub(u, driver, week))!;
  }
  const pdfUrl = `/api/paystub/${v.driver.id}/${v.week.start}?v=${v.paystub?.version ?? 1}-${v.adjustments.length}-${v.paystub?.emailedAt ? 1 : 0}`;
  const lines = [...v.result.additions, ...v.result.deductions].map((l) => ({ key: l.key, label: l.label }));

  return (
    <main className="wrap">
      <div className="row between">
        <Link className="btn btn-ghost" href={`/?week=${v.week.start}`}>Back to week</Link>
        <a className="btn btn-ghost" href={pdfUrl} download>Download PDF</a>
      </div>
      <h2 style={{ fontSize: 24 }}>{v.driver.firstName} {v.driver.lastName} · {shortDate(v.week.start)} – {shortDate(v.week.end)}/{v.week.end.slice(0, 4)}</h2>
      {v.result.blockers.map((b) => <div key={b} className="banner banner-amber">{b}</div>)}
      {v.paystub?.emailedAt && <div className="banner banner-green">Emailed to {v.company.paystubTo} from {v.company.paystubFrom} on {new Date(v.paystub.emailedAt).toLocaleString("en-US", { timeZone: "America/New_York" })}, PDF attached. This paystub is locked.</div>}
      <div className="card pad small"><b style={{ color: "#6EE7B7" }}>Flash drive</b> <span className="mono">{v.savedPath}</span> <span className="muted">· saved by the laptop helper, re-saved after every change</span></div>

      <div className="row" style={{ alignItems: "flex-start", gap: 18 }}>
        <div className="card" style={{ flex: "1 1 760px", minWidth: 0, overflow: "hidden" }}>
          <div className="row between small" style={{ padding: "10px 16px", borderBottom: "1px solid var(--line)" }}>
            <span><b style={{ color: "#FCA5A5" }}>PDF</b> {v.savedPath.split("\\").pop()}</span>
            <span className="muted">Version {v.paystub?.version ?? 1}</span>
          </div>
          <iframe title="Paystub PDF" src={pdfUrl} style={{ width: "100%", height: 900, border: 0, background: "#fff" }} />
        </div>
        {admin && (
          <Review
            driverId={v.driver.id}
            weekStart={v.week.start}
            locked={!!v.paystub?.emailedAt}
            lines={lines}
            adjustments={v.adjustments.map((a) => ({ id: a.id, type: a.type, description: a.description, lineKey: a.lineKey, amount: a.amount, lineLabel: lines.find((l) => l.key === a.lineKey)?.label ?? null }))}
            needsInsurance={v.week.isLastOfMonth && !v.insuranceEntered}
            monthName={v.week.monthName}
            blockers={v.result.blockers}
            from={v.company.paystubFrom}
            to={v.company.paystubTo}
            senderReady={senderConfigured(v.company.paystubFrom)}
          />
        )}
      </div>
    </main>
  );
}
