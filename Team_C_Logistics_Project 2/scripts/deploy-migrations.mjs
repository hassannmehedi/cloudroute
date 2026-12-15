import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import pg from "pg";

const { Client } = pg;
const migrationName = "202612140001_initial_next_platform";
const prismaCli = resolve("node_modules/prisma/build/index.js");
const client = new Client({ connectionString: process.env.DATABASE_URL });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required before applying database migrations.");
}

try {
  await client.connect();
  const { rows: [state] } = await client.query(`
    SELECT
      EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'parcels'
      ) AS has_parcels,
      EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = '_prisma_migrations'
      ) AS has_history
  `);

  if (state.has_parcels && !state.has_history) {
    const migrationPath = resolve("prisma/migrations", migrationName, "migration.sql");
    const migrationSql = await readFile(migrationPath, "utf8");
    await client.query("BEGIN");
    try {
      await client.query(migrationSql);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
    console.info("Applied additive CloudRoute schema to the existing parcel database.");
    execFileSync(process.execPath, [prismaCli, "migrate", "resolve", "--applied", migrationName], { stdio: "inherit" });
    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], { stdio: "inherit" });
  } else {
    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], { stdio: "inherit" });
  }
} finally {
  await client.end();
}
