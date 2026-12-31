// Runs on every deploy (see "build" in package.json):
// 1. applies database migrations, 2. loads demo data if the database is empty.
//
//   npm run db:migrate            → migrate + seed if empty
//   npm run db:reset-demo -- --yes → DELETE ALL DATA and reload the demo data

import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "../src/db/schema";

type DB = PostgresJsDatabase<typeof schema>;

/** Opens the database: normal Postgres, or the built-in local database for `npm run local`. */
async function open(url: string): Promise<{ db: DB; run: (db: DB) => Promise<void>; close: () => Promise<void> }> {
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle: d } = await import("drizzle-orm/pglite");
    const { migrate: m } = await import("drizzle-orm/pglite/migrator");
    const client = new PGlite(url.slice("pglite:".length) || ".pglite");
    const db = d(client, { schema });
    return {
      db: db as unknown as DB,
      run: () => m(db, { migrationsFolder: "./drizzle" }),
      close: () => client.close(),
    };
  }
  const client = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  const db = drizzle(client, { schema });
  return { db, run: (x) => migrate(x, { migrationsFolder: "./drizzle" }), close: () => client.end() };
}
import { isEmpty, seed, DEMO_CLIENT_EMAIL, DEMO_STYLIST_EMAIL } from "./seed-data";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("✖ DATABASE_URL is not set. Add it in Vercel → Settings → Environment Variables (see README.md).");
    process.exit(1);
  }
  const reset = process.argv.includes("--reset");
  const { db, run, close } = await open(url);

  if (reset) {
    if (!process.argv.includes("--yes")) {
      console.error("✖ This deletes ALL data. Run again with --yes to confirm.");
      process.exit(1);
    }
    console.log("• Resetting database…");
    await db.execute(sql`drop schema if exists drizzle cascade`);
    await db.execute(sql`drop schema public cascade`);
    await db.execute(sql`create schema public`);
  }

  console.log("• Applying migrations…");
  await run(db);

  if (await isEmpty(db)) {
    const pw = process.env.DEMO_PASSWORD || "WedRobe@2026";
    console.log("• Database is empty, loading demo data…");
    await seed(db, pw);
    console.log(`✔ Demo data loaded. Stylist login: ${DEMO_STYLIST_EMAIL} · Client login: ${DEMO_CLIENT_EMAIL}`);
    if (!process.env.DEMO_PASSWORD) console.log("  (Password is the default from README.md. Set DEMO_PASSWORD to change it.)");
  } else {
    console.log("• Data already present, skipping demo data.");
  }
  await close();
  console.log("✔ Database ready.");
}

main().catch((e) => {
  console.error("✖ Database setup failed:", e);
  process.exit(1);
});
