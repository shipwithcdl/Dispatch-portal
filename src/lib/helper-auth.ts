import "server-only";
import { timingSafeEqual } from "node:crypto";

/** The laptop helper sends HELPER_TOKEN as a Bearer token. */
export function helperAuthorized(req: Request, envName = "HELPER_TOKEN"): boolean {
  const want = process.env[envName];
  if (!want || want.length < 32) return false;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}
