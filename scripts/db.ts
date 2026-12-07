// Shared DB setup for scripts (outside Next.js, so no "server-only").
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import postgres from "postgres";
import { mkdirSync } from "node:fs";
import * as schema from "../src/db/schema";

export async function openDb() {
  const url = process.env.DATABASE_URL ?? "pglite:./.data/db";
  if (url.startsWith("pglite:")) {
    mkdirSync(url.slice(7), { recursive: true });
    const db = drizzlePglite(url.slice(7), { schema });
    await migratePglite(db, { migrationsFolder: "./drizzle" });
    return { db, close: async () => { await db.$client.close(); } };
  }
  const client = postgres(url, { prepare: false, max: 1 });
  const db = drizzlePg(client, { schema });
  await migratePg(db, { migrationsFolder: "./drizzle" });
  return { db, close: async () => { await client.end(); } };
}
