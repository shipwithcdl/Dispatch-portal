"use client";
import { useActionState, useState, useTransition } from "react";
import { addAdjustment, emailPaystub, removeAdjustment, setInsurance } from "@/app/actions/paystub";
import { fmt } from "@/lib/money";

interface Props {
  driverId: string; weekStart: string; locked: boolean;
  lines: { key: string; label: string }[];
  adjustments: { id: number; type: "add" | "ded" | "fix"; description: string | null; lineKey: string | null; amount: number; lineLabel: string | null }[];
  needsInsurance: boolean; monthName: string; blockers: string[];
  from: string; to: string; senderReady: boolean;
}

export default function Review(p: Props) {
  const [type, setType] = useState<"add" | "ded" | "fix">("add");
  const [adjErr, adjAction, adjPending] = useActionState(addAdjustment.bind(null, p.driverId, p.weekStart), undefined);
  const [insErr, insAction, insPending] = useActionState(setInsurance.bind(null, p.driverId, p.weekStart), undefined);
  const [mailErr, mailAction, mailPending] = useActionState(emailPaystub.bind(null, p.driverId, p.weekStart), undefined);
  const [removing, startRemove] = useTransition();
  const canSend = !p.locked && p.blockers.length === 0;

  return (
    <div className="card pad" style={{ flex: "0 1 380px", minWidth: 300, display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h3 style={{ fontSize: 19 }}>Review paystub</h3>
        <div className="muted small" style={{ marginTop: 4 }}>Anything to change? Apply it and the PDF updates. If it all looks right, send the email.</div>
      </div>

      {p.needsInsurance && !p.locked && (
        <form action={insAction} className="banner banner-amber" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <b>Last week of {p.monthName}: enter insurance</b>
          <label className="f">Insurance amount (USD)<input className="fld" name="amount" inputMode="decimal" placeholder="0.00" /></label>
          <div className="row">
            <button className="btn btn-blue btn-sm" disabled={insPending}>Add to paystub</button>
            <button className="btn btn-ghost btn-sm" name="none" value="1" disabled={insPending}>No insurance this month</button>
          </div>
          {insErr && <div>{insErr}</div>}
        </form>
      )}

      {!p.locked && (
        <form action={adjAction} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input type="hidden" name="type" value={type} />
          <div className="row" style={{ gap: 6 }}>
            {([["add", "Add addition"], ["ded", "Add deduction"], ["fix", "Correct a line"]] as const).map(([k, label]) => (
              <button type="button" key={k} onClick={() => setType(k)} className={`btn btn-sm ${type === k ? "" : "btn-ghost"}`} style={type === k ? { background: "var(--text)", color: "var(--bg)" } : undefined}>{label}</button>
            ))}
          </div>
          {type === "fix" ? (
            <label className="f">Line to correct
              <select className="fld" name="lineKey">{p.lines.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}</select>
            </label>
          ) : (
            <label className="f">Description<input className="fld" name="description" placeholder={type === "add" ? "e.g. Lumper reimbursement" : "e.g. Cash advance"} /></label>
          )}
          <label className="f">{type === "fix" ? "New amount (USD)" : "Amount (USD)"}<input className="fld" name="amount" inputMode="decimal" placeholder="0.00" /></label>
          <button className="btn btn-blue" disabled={adjPending}>{adjPending ? "Applying…" : "Apply change"}</button>
          {adjErr && <div className="banner banner-red">{adjErr}</div>}
        </form>
      )}

      {p.adjustments.length > 0 && (
        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="muted" style={{ fontSize: 12, fontWeight: 700 }}>CHANGES APPLIED</div>
          {p.adjustments.map((a) => (
            <div key={a.id} className="row between small">
              <span>{a.type === "add" ? `Added: ${a.description}` : a.type === "ded" ? `Deducted: ${a.description}` : `Corrected: ${a.lineLabel ?? a.lineKey}`} {fmt(a.amount)}</span>
              {!p.locked && <button className="btn btn-ghost btn-sm" style={{ color: "#FCA5A5" }} disabled={removing} onClick={() => startRemove(() => removeAdjustment(p.driverId, p.weekStart, a.id))}>Remove</button>}
            </div>
          ))}
        </div>
      )}

      <form action={mailAction} style={{ borderTop: "1px solid var(--line)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
        <button className={`btn ${p.locked || canSend ? "btn-green" : "btn-ghost"}`} disabled={!canSend || mailPending} style={{ minHeight: 50, fontSize: 16, justifyContent: "center" }}>
          {p.locked ? "Emailed" : mailPending ? "Sending…" : "All good, send email"}
        </button>
        <div className="muted small">
          {p.locked ? `Sent to ${p.to}.` : p.blockers.length ? p.blockers[0] : `Sends this PDF from ${p.from} to ${p.to}.`}
          {!p.locked && !p.senderReady && " Sending from this mailbox isn't connected yet."}
        </div>
        {mailErr && <div className="banner banner-red">{mailErr}</div>}
      </form>
    </div>
  );
}
