"use client";
import { useActionState, useTransition } from "react";
import { addViewer, removeUser } from "@/app/actions/admin";

export function AddViewer() {
  const [msg, action, pending] = useActionState(addViewer, undefined);
  return (
    <form action={action} className="card pad" style={{ display: "grid", gap: 10 }}>
      <b>Add a Partnerbc viewer</b>
      <div className="row" style={{ alignItems: "stretch" }}>
        <label className="f" style={{ flex: 1 }}>Name<input className="fld" name="name" /></label>
        <label className="f" style={{ flex: 1 }}>Email<input className="fld" name="email" type="email" /></label>
        <label className="f" style={{ flex: 1 }}>Temporary password<input className="fld" name="password" type="text" autoComplete="new-password" /></label>
      </div>
      {msg === "ok" ? <div className="banner banner-green">Viewer added. Give them the password in person or by phone.</div> : msg ? <div className="banner banner-red">{msg}</div> : null}
      <button className="btn btn-blue" disabled={pending}>Add viewer</button>
    </form>
  );
}

export function RemoveUser({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => { if (window.confirm("Remove this login?")) start(() => removeUser(id)); }}>Remove</button>;
}
