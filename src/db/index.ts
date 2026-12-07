import "server-only";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import postgres from "postgres";
import { mkdirSync } from "node:fs";
import * as schema from "./schema";

// DATABASE_URL=postgres://...  -> real Postgres (hosting)
// DATABASE_URL unset or "pglite:./.data/db" -> local file database for development
function makeDb() {
  const url = process.env.DATABASE_URL ?? "pglite:./.data/db";
  if (url.startsWith("pglite:")) {
    mkdirSync(url.slice(7), { recursive: true });
    return drizzlePglite(url.slice("pglite:".length), { schema });
  }
  return drizzlePg(postgres(url, { prepare: false }), { schema });
}

type DB = ReturnType<typeof makeDb>;
const g = globalThis as unknown as { __db?: DB };
export const db: DB = g.__db ?? (g.__db = makeDb());
export { schema };
