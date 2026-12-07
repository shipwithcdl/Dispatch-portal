import Link from "next/link";
import { db, schema } from "@/db";
import { and, eq, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth/access";
import { companiesFor, driversFor, loadsInWeek, payLoads } from "@/lib/data";
import { fmt } from "@/lib/money";
import { addDays, shortDate, toISO, weekDays, weekInfo } from "@/lib/weeks";

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function today(): string {
  // dates are business dates in Eastern time
  return toISO(new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }) + " UTC"));
}

export default async function Schedule({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const u = await requireUser();
  const admin = u.role === "admin";
  const sp = await searchParams;
  const w = weekInfo(sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : today());
  const days = weekDays(w.start);
  const companies = await companiesFor(u);
  const drivers = await driversFor(u);
  const loads = await loadsInWeek(drivers.map((d) => d.id), w.start);
  const stubs = drivers.length ? await db.select().from(schema.paystubs).where(and(inArray(schema.paystubs.driverId, drivers.map((d) => d.id)), eq(schema.paystubs.weekStart, w.start))) : [];

  return (
    <main className="wrap">
      <div className="row between">
        <div>
          <h2 style={{ fontSize: 28 }}>Week of {shortDate(w.start)} – {shortDate(w.end)}/{w.end.slice(0, 4)}</h2>
          <div className="muted small" style={{ marginTop: 4 }}>
            Pay counts loads by pickup date.{w.isFirstOfMonth ? ` First week of ${w.monthName}: ELD and Prepass charges (Colibri).` : ""}{w.isLastOfMonth ? ` Last week of ${w.monthName}: insurance${admin ? " needs to be entered" : ""}, DAT load board.` : ""}
          </div>
        </div>
        <div className="row">
          <Link className="btn btn-ghost" href={`/?week=${addDays(w.start, -7)}`} aria-label="Previous week">‹</Link>
          <Link className="btn btn-ghost" href="/">This week</Link>
          <Link className="btn btn-ghost" href={`/?week=${addDays(w.start, 7)}`} aria-label="Next week">›</Link>
        </div>
      </div>

      {companies.map((c) => {
        const ds = drivers.filter((d) => d.companyId === c.id);
        const coGross = ds.reduce((a, d) => a + payLoads(loads, d.id, w.start).reduce((x, l) => x + l.rate, 0), 0);
        return (
          <section key={c.id} className="card" style={{ overflow: "hidden" }}>
            <div className="pad row between" style={{ borderBottom: `3px solid ${c.color}` }}>
              <div>
                <h3 style={{ fontSize: 22 }}>{c.name}</h3>
                <div className="muted small">Paystubs emailed from {c.paystubFrom} to {c.paystubTo}{admin ? "" : " · View only"}</div>
              </div>
              <div className="small"><span className="muted">Week gross</span> <b style={{ fontSize: 18 }}>{fmt(coGross)}</b></div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: 1300, tableLayout: "fixed" }}>
                <colgroup><col style={{ width: 290 }} />{days.map((d) => <col key={d} />)}</colgroup>
                <thead>
                  <tr><th>Driver · week gross</th>{days.map((d, i) => <th key={d}>{DAY_NAMES[i]}<div style={{ color: "var(--text)", fontSize: 14 }}>{shortDate(d)}</div></th>)}</tr>
                </thead>
                <tbody>
                  {ds.map((d) => {
                    const mine = payLoads(loads, d.id, w.start);
                    const gross = mine.reduce((a, l) => a + l.rate, 0);
                    const stub = stubs.find((s) => s.driverId === d.id);
                    return (
                      <tr key={d.id}>
                        <td style={{ verticalAlign: "top", whiteSpace: "normal" }}>
                          <div className="row between"><b>{d.firstName} {d.lastName}</b><b>{fmt(gross)}</b></div>
                          <div className="small soft" style={{ lineHeight: 1.6, marginTop: 4 }}>
                            <div>{d.phone || <span className="muted">Phone not set</span>}</div>
                            <div>Truck # {d.truckNumber || "—"} · Trailer # {d.trailerNumber || "—"}</div>
                            <div>VIN {d.vin || "—"}</div>
                            <div>{d.usCitizen == null ? "Citizenship not set" : d.usCitizen ? "US citizen" : "Not US citizen"} · {d.twic == null ? "TWIC not set" : d.twic ? "TWIC" : "No TWIC"}</div>
                          </div>
                          <div className="row" style={{ marginTop: 8 }}>
                            {d.isOwner ? <span className="chip">Owner, no paystub</span> : (
                              <>
                                <span className="chip" style={stub?.emailedAt ? { background: "#064E3B", color: "#6EE7B7" } : stub ? { background: "#422006", color: "#FDE68A" } : {}}>
                                  {stub?.emailedAt ? "Emailed" : stub ? "Generated" : "Not generated"}
                                </span>
                                {(admin || stub) && <Link className="btn btn-blue btn-sm" href={`/paystub/${d.id}/${w.start}`}>{admin ? (stub ? "Open paystub" : "Generate paystub") : "View paystub"}</Link>}
                              </>
                            )}
                            {admin && <Link className="btn btn-ghost btn-sm" href={`/drivers/${d.id}`}>Edit</Link>}
                          </div>
                        </td>
                        {days.map((day) => {
                          const drops = loads.filter((l) => l.driverId === d.id && l.dropDate === day);
                          const pus = loads.filter((l) => l.driverId === d.id && l.puDate === day);
                          return (
                            <td key={day} style={{ verticalAlign: "top", whiteSpace: "normal", fontSize: 13 }}>
                              <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>DROP OFF</div>
                              {drops.length ? drops.map((l) => <div key={l.id}>{l.dropCity}, {l.dropState}</div>) : <div className="muted">—</div>}
                              <div className="muted" style={{ fontSize: 11, fontWeight: 700, marginTop: 8 }}>PICK UP</div>
                              {pus.length ? pus.map((l) => <div key={l.id}>{admin ? <Link href={`/loads/${l.id}`} style={{ color: "inherit" }}>{l.puCity}, {l.puState}</Link> : <>{l.puCity}, {l.puState}</>} <b>{fmt(l.rate)}</b>{l.loadNumber ? <div className="muted" style={{ fontSize: 11 }}>#{l.loadNumber}</div> : null}</div>) : <div className="muted">—</div>}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      {admin && <div className="row"><Link className="btn btn-ghost" href="/loads/new">Add a load by hand</Link></div>}
    </main>
  );
}
