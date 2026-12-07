import { adminPage } from "@/lib/auth/access";
import { driversFor } from "@/lib/data";
import LoadForm from "../load-form";

export default async function NewLoad() {
  const u = await adminPage();
  const drivers = (await driversFor(u)).map((d) => ({ id: d.id, name: `${d.firstName} ${d.lastName}` }));
  return <main className="wrap" style={{ maxWidth: 820 }}><h2>Add a load</h2><LoadForm id={null} drivers={drivers} /></main>;
}
