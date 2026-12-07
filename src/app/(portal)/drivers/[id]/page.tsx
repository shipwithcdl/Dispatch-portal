import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { adminPage } from "@/lib/auth/access";
import DriverForm from "./form";

export default async function EditDriver({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  const [d] = await db.select().from(schema.drivers).where(eq(schema.drivers.id, id)).limit(1);
  if (!d) notFound();
  return (
    <main className="wrap" style={{ maxWidth: 640 }}>
      <h2>{d.firstName} {d.lastName}</h2>
      <DriverForm d={d} />
    </main>
  );
}
