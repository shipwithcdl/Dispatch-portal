import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { adminPage } from "@/lib/auth/access";
import { AddViewer, RemoveUser } from "./forms";

export default async function Users() {
  await adminPage();
  const users = await db.select().from(schema.users).orderBy(asc(schema.users.id));
  return (
    <main className="wrap" style={{ maxWidth: 900 }}>
      <h2 style={{ fontSize: 28 }}>Users</h2>
      <div className="muted small">You are the only admin. Viewers see Partnerbc LLC only (drivers, schedule, paystubs you generated, RTS invoices) and can&apos;t change anything.</div>
      <div className="card"><table className="t">
        <thead><tr><th>Name</th><th>Email</th><th>Access</th><th></th></tr></thead>
        <tbody>{users.map((x) => (
          <tr key={x.id}><td>{x.name}</td><td>{x.email}</td><td>{x.role === "admin" ? "Admin, both companies" : "View only, Partnerbc LLC"}</td><td>{x.role !== "admin" && <RemoveUser id={x.id} />}</td></tr>
        ))}</tbody>
      </table></div>
      <AddViewer />
    </main>
  );
}
