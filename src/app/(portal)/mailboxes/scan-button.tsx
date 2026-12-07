"use client";
import { useState, useTransition } from "react";
import { scanNow } from "@/app/actions/admin";

export default function ScanButton() {
  const [pending, start] = useTransition();
  const [out, setOut] = useState("");
  return (
    <div className="row">
      <button className="btn btn-blue" disabled={pending} onClick={() => start(async () => setOut(await scanNow()))}>{pending ? "Scanning…" : "Scan now"}</button>
      <span className="small muted">Runs on its own weekdays at 9:00 AM.</span>
      {out && <pre className="small" style={{ whiteSpace: "pre-wrap", width: "100%" }}>{out}</pre>}
    </div>
  );
}
