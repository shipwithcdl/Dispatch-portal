import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { adminPage } from "@/lib/auth/access";
import { driversFor } from "@/lib/data";
import LoadForm from "../load-form";

const dollars = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2));

export default async function EditLoad({ params }: { params: Promise<{ id: string }> }) {
  const u = await adminPage();
  const { id } = await params;
  const [l] = await db.select().from(schema.loads).where(eq(schema.loads.id, Number(id))).limit(1);
  if (!l) notFound();
  const drivers = (await driversFor(u)).map((d) => ({ id: d.id, name: `${d.firstName} ${d.lastName}` }));
  return (
    <main className="wrap" style={{ maxWidth: 820 }}>
      <h2>Edit load {l.loadNumber}</h2>
      <LoadForm id={l.id} drivers={drivers} d={{ ...l, rate: dollars(l.rate), detention: dollars(l.detention), layover: dollars(l.layover) }} />
    </main>
  );
}
