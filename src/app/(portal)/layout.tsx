import Link from "next/link";
import { requireUser } from "@/lib/auth/access";
import { logout } from "../login/actions";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const admin = u.role === "admin";
  return (
    <>
      <nav className="nav">
        <div className="in">
          <div className="row" style={{ gap: 6 }}>
            <Link href="/" className="l" style={{ fontFamily: "var(--font-head)", fontSize: 18, color: "#fff" }}>Dispatch Portal</Link>
            <Link href="/" className="l">Schedule</Link>
            <Link href="/invoices" className="l">RTS invoices</Link>
            {admin && <Link href="/mailboxes" className="l">Mailboxes &amp; folders</Link>}
            {admin && <Link href="/users" className="l">Users</Link>}
          </div>
          <form action={logout} className="row small">
            <span className="muted">{u.name}{admin ? " · admin" : " · view only"}</span>
            <button className="btn btn-ghost btn-sm">Sign out</button>
          </form>
        </div>
      </nav>
      {children}
    </>
  );
}
