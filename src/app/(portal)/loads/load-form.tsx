"use client";
import { useActionState } from "react";
import { saveLoad } from "@/app/actions/admin";

export interface LoadDefaults {
  driverId?: string; puDate?: string; puCity?: string; puState?: string; dropDate?: string | null; dropCity?: string; dropState?: string;
  broker?: string | null; loadNumber?: string; poNumber?: string | null; proNumber?: string | null; orderNumber?: string | null;
  rate?: string; detention?: string; layover?: string;
}

function F({ n, label, type = "text", v, w = 1 }: { n: keyof LoadDefaults; label: string; type?: string; v?: string | null; w?: number }) {
  return <label className="f" style={{ flex: w }}>{label}<input className="fld" name={n} type={type} defaultValue={v ?? ""} /></label>;
}

export default function LoadForm({ id, drivers, d = {} }: { id: number | null; drivers: { id: string; name: string }[]; d?: LoadDefaults }) {
  const [err, action, pending] = useActionState(saveLoad.bind(null, id), undefined);
  return (
    <form action={action} className="card pad" style={{ display: "grid", gap: 12 }}>
      <label className="f">Driver
        <select className="fld" name="driverId" defaultValue={d.driverId}>{drivers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      </label>
      <div className="row" style={{ alignItems: "stretch" }}><F n="puDate" label="Pickup date" type="date" v={d.puDate} /><F n="puCity" label="Pickup city" v={d.puCity} w={2} /><F n="puState" label="State" v={d.puState} /></div>
      <div className="row" style={{ alignItems: "stretch" }}><F n="dropDate" label="Drop off date" type="date" v={d.dropDate} /><F n="dropCity" label="Drop off city" v={d.dropCity} w={2} /><F n="dropState" label="State" v={d.dropState} /></div>
      <div className="row" style={{ alignItems: "stretch" }}><F n="broker" label="Broker" v={d.broker} w={2} /><F n="loadNumber" label="Load #" v={d.loadNumber} /></div>
      <div className="row" style={{ alignItems: "stretch" }}><F n="poNumber" label="PO #" v={d.poNumber} /><F n="proNumber" label="PRO #" v={d.proNumber} /><F n="orderNumber" label="Order #" v={d.orderNumber} /></div>
      <div className="row" style={{ alignItems: "stretch" }}><F n="rate" label="Rate ($)" v={d.rate} /><F n="detention" label="Detention ($)" v={d.detention} /><F n="layover" label="Layover ($)" v={d.layover} /></div>
      {err && <div className="banner banner-red">{err}</div>}
      <button className="btn btn-blue" disabled={pending}>Save load</button>
    </form>
  );
}
