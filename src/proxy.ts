import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

// Quick check only: send people without a valid session to /login.
// Real permission checks happen on the server in every page and action.
export async function proxy(req: NextRequest) {
  const token = req.cookies.get("session")?.value;
  let ok = false;
  if (token && process.env.SESSION_SECRET) {
    try {
      await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
      ok = true;
    } catch {}
  }
  if (!ok) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  // everything except the login page, Next internals, the helper/cron APIs (own auth) and static files
  matcher: ["/((?!login|api/helper|api/cron|_next/static|_next/image|favicon.ico).*)"],
};
