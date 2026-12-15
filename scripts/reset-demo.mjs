#!/usr/bin/env node
/**
 * Reset the whole instance: drops every table and re-applies the baseline
 * migration, producing a clean, empty database ready for `/setup`.
 *
 * WARNING: destructive and irreversible. Make sure you have a backup first.
 *
 * Usage: ALLOW_DATABASE_RESET=1 node scripts/reset-demo.mjs
 */
import { execSync } from "child_process";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL?.trim();

if (!connectionString) {
  console.error("DATABASE_URL is not configured.");
  process.exit(1);
}

if (process.env.ALLOW_DATABASE_RESET !== "1" || process.env.NODE_ENV === "production") {
  const reason =
    process.env.NODE_ENV === "production"
      ? "NODE_ENV=production"
      : "ALLOW_DATABASE_RESET is not set to 1";
  console.error(`[reset] Refusing to reset the database (${reason}).`);
  console.error(
    "[reset] This drops the public and drizzle schemas. Re-run with ALLOW_DATABASE_RESET=1 against a disposable database.",
  );
  process.exit(1);
}

function describeTarget(value) {
  try {
    const parsed = new URL(value);
    const database = parsed.pathname.replace(/^\//, "") || "(none)";
    return `${parsed.hostname}${parsed.port ? `:${parsed.port}` : ""}/${database}`;
  } catch {
    return "(unparseable DATABASE_URL)";
  }
}

console.log(`[reset] Target database: ${describeTarget(connectionString)}`);
const pool = new Pool({ connectionString });

async function main() {
  console.log("[reset] Dropping schemas public and drizzle...");
  await pool.query("DROP SCHEMA IF EXISTS public CASCADE");
  await pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE");
  await pool.query("CREATE SCHEMA public");
  console.log("[reset] Schemas dropped.");

  console.log("[reset] Re-applying the baseline migration...");
  execSync("npx drizzle-kit migrate", { stdio: "inherit", cwd: process.cwd() });

  console.log("[reset] Done. The instance is empty; open the app and go to /setup.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
