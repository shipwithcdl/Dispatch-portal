import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL ?? "pglite:./.data/db";

export default defineConfig(
  url.startsWith("pglite:")
    ? { dialect: "postgresql", driver: "pglite", schema: "./src/db/schema.ts", out: "./drizzle", dbCredentials: { url: url.slice(7) } }
    : { dialect: "postgresql", schema: "./src/db/schema.ts", out: "./drizzle", dbCredentials: { url } },
);
