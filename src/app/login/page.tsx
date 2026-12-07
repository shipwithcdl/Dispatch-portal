"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, undefined);
  return (
    <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <form action={action} className="card" style={{ padding: 40, width: "100%", maxWidth: 400, display: "flex", flexDirection: "column", gap: 18 }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Dispatch Portal</h1>
          <div className="muted small" style={{ marginTop: 4 }}>Colibri Trans Inc · Partnerbc LLC</div>
        </div>
        <label className="f">Email<input className="fld" name="email" type="email" autoComplete="username" required /></label>
        <label className="f">Password<input className="fld" name="password" type="password" autoComplete="current-password" required /></label>
        {error && <div className="banner banner-red">{error}</div>}
        <button className="btn btn-blue" disabled={pending} style={{ justifyContent: "center", minHeight: 46 }}>{pending ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
