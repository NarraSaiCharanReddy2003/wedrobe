import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;

declare global {
  var __wedrobeDb: DB | undefined;
}

/**
 * DATABASE_URL can be:
 *  - a normal Postgres URL (Supabase, Vercel, any Postgres), used in production
 *  - "pglite:<folder>", a built-in database stored in a local folder (for `npm run local`)
 */
function createDb(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. See README.md → Environment variables, or use `npm run local`.");
  }
  if (url.startsWith("pglite:")) {
    // Loaded only in local mode, so production never bundles the embedded database.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle: drizzlePglite } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
    const client = new PGlite(url.slice("pglite:".length) || ".pglite");
    return drizzlePglite(client, { schema }) as unknown as DB;
  }
  const sql = postgres(url, {
    // Supabase's pooled connection (port 6543) runs in transaction mode,
    // which does not support prepared statements.
    prepare: false,
    max: 5,
    idle_timeout: 20,
  });
  return drizzle(sql, { schema });
}

export const db: DB = globalThis.__wedrobeDb ?? createDb();
globalThis.__wedrobeDb = db;

export type { DB };
export { schema };
