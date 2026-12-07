"use client";
import { useActionState, useState, useTransition } from "react";
import { emailRtsReport, markSubmitted, prepareInvoice, uploadRtsReport } from "@/app/actions/invoices";

export function InvoiceButtons(p: { admin: boolean; loadId: number; invoiceId: number | null; prepared: string | null; submitted: string | null; source: string | null }) {
  const [pending, start] = useTransition();
  return (
    <>
      <td>{p.prepared ? <span className="pill pill-green">Prepared {p.prepared}</span>
        : p.admin ? <button className="btn btn-red btn-sm" disabled={pending} onClick={() => start(() => prepareInvoice(p.loadId))}>Prepare invoice</button>
        : <span className="pill pill-red">Not yet</span>}</td>
      <td>{p.submitted ? <><span className="pill pill-green">Submitted {p.submitted}</span><div className="muted" style={{ fontSize: 11 }}>{p.source === "rts" ? "Found in RTS" : "Marked by you"}</div></>
        : p.admin && p.invoiceId ? <button className="btn btn-red btn-sm" disabled={pending} onClick={() => start(() => markSubmitted(p.invoiceId!))}>Mark submitted</button>
        : <span className="pill pill-red">Not yet</span>}</td>
    </>
  );
}

export function ReportButtons(p: { admin: boolean; id: number; downloaded: string | null; emailed: string | null }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | undefined>();
  return (
    <>
      <td>{p.downloaded ? <span className="pill pill-green">Downloaded {p.downloaded}</span> : <span className="pill pill-red">Download</span>}</td>
      <td>
        {p.emailed ? <span className="pill pill-green">Emailed {p.emailed}</span>
          : p.admin && p.downloaded ? <button className="btn btn-red btn-sm" disabled={pending} onClick={() => start(async () => setErr(await emailRtsReport(p.id)))}>Email</button>
          : <span className="pill pill-red">Email</span>}
        {err && <div style={{ color: "#FCA5A5", fontSize: 12, whiteSpace: "normal" }}>{err}</div>}
      </td>
    </>
  );
}

export function UploadReport({ companies }: { companies: { id: string; name: string }[] }) {
  const [msg, action, pending] = useActionState(uploadRtsReport, undefined);
  return (
    <form action={action} className="row" style={{ alignItems: "flex-end", background: "var(--head)", padding: 12, borderRadius: 10 }}>
      <label className="f">Company<select className="fld" name="companyId">{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="f">RTS purchase date<input className="fld" type="date" name="purchaseDate" /></label>
      <label className="f">Report PDF<input className="fld" type="file" name="file" accept="application/pdf" /></label>
      <button className="btn btn-blue" disabled={pending}>Add report</button>
      <span className="small muted">Until RTS downloads run on their own.</span>
      {msg && msg !== "ok" && <span style={{ color: "#FCA5A5" }}>{msg}</span>}
    </form>
  );
}
