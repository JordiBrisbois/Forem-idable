#!/usr/bin/env node
/**
 * Applies database migrations once, then starts `next start`.
 *
 * The migration step is guarded by a Postgres advisory lock so that several
 * containers booting at the same time (or a boot hook racing this script)
 * serialise instead of applying the same migration twice. Keep the lock key in
 * sync with MIGRATION_LOCK_KEY in `src/lib/server/migrations.ts`.
 *
 * Usage: npm run start:migrate
 */
import { execSync } from "child_process";
import { Pool } from "pg";

const MIGRATION_LOCK_KEY = 1_718_183_525;

const connectionString = process.env.DATABASE_URL?.trim();

function startNext() {
  console.log("[start] Starting Next.js...");
  execSync("npx next start", { stdio: "inherit", cwd: process.cwd() });
}

async function main() {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    console.log("[start] Acquiring migration lock...");
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);

    console.log("[start] Applying database migrations...");
    execSync("npx drizzle-kit migrate", { stdio: "inherit", cwd: process.cwd() });
    console.log("[start] Migrations applied.");
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_KEY]);
    } catch {
      // The lock is released when the connection closes anyway.
    }
    client.release();
    await pool.end();
  }
}

main()
  .then(() => {
    try {
      startNext();
    } catch (error) {
      console.error(
        "[start] Next.js failed to start:",
        error instanceof Error ? error.message : error,
      );
      process.exit(1);
    }
  })
  .catch((error) => {
    console.error(
      "[start] Migration failed, refusing to start:",
      error instanceof Error ? error.message : error,
    );
    process.exit(1);
  });
