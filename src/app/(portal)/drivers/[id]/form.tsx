"use client";
import { useActionState } from "react";
import { saveDriver } from "@/app/actions/admin";
import type { Driver } from "@/lib/data";

const yn = (v: boolean | null) => (v === true ? "yes" : v === false ? "no" : "");

export default function DriverForm({ d }: { d: Driver }) {
  const [err, action, pending] = useActionState(saveDriver.bind(null, d.id), undefined);
  return (
    <form action={action} className="card pad" style={{ display: "grid", gap: 12 }}>
      <label className="f">Phone<input className="fld" name="phone" defaultValue={d.phone ?? ""} /></label>
      <label className="f">Hometown<input className="fld" name="hometown" defaultValue={d.hometown ?? ""} /></label>
      <div className="row" style={{ alignItems: "stretch" }}>
        <label className="f" style={{ flex: 1 }}>Truck #<input className="fld" name="truckNumber" defaultValue={d.truckNumber ?? ""} /></label>
        <label className="f" style={{ flex: 1 }}>Trailer #<input className="fld" name="trailerNumber" defaultValue={d.trailerNumber ?? ""} /></label>
      </div>
      <label className="f">Truck VIN<input className="fld mono" name="vin" maxLength={17} defaultValue={d.vin ?? ""} /></label>
      <div className="row" style={{ alignItems: "stretch" }}>
        <label className="f" style={{ flex: 1 }}>US citizen
          <select className="fld" name="usCitizen" defaultValue={yn(d.usCitizen)}><option value="">Not set</option><option value="yes">US citizen</option><option value="no">Not US citizen</option></select>
        </label>
        <label className="f" style={{ flex: 1 }}>TWIC
          <select className="fld" name="twic" defaultValue={yn(d.twic)}><option value="">Not set</option><option value="yes">TWIC</option><option value="no">No TWIC</option></select>
        </label>
      </div>
      <label className="f">Driver&apos;s company (on paystub)<input className="fld" name="businessName" defaultValue={d.businessName ?? ""} /></label>
      {err && <div className="banner banner-red">{err}</div>}
      <button className="btn btn-blue" disabled={pending}>Save</button>
    </form>
  );
}
