import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { Pool, type PoolClient } from "pg";
import { logServerEvent } from "@/lib/server/observability";

interface MigrationJournalEntry {
  idx: number;
  when: number;
  tag: string;
  breakpoints: boolean;
}

interface MigrationFile {
  tag: string;
  folderMillis: number;
  hash: string;
  statements: string[];
}

const MIGRATIONS_SCHEMA = "drizzle";
const MIGRATIONS_TABLE = "__drizzle_migrations";

/**
 * Advisory-lock key that serialises migration runs across every process that
 * talks to this database (replicas, the dedicated start script, boot hooks).
 * Keep in sync with `scripts/start-with-migrate.mjs`.
 */
export const MIGRATION_LOCK_KEY = 1_718_183_525;

function getMigrationsFolder() {
  return path.join(process.cwd(), "drizzle");
}

async function readMigrationFiles(): Promise<MigrationFile[]> {
  const migrationsFolder = getMigrationsFolder();
  const journalPath = path.join(migrationsFolder, "meta", "_journal.json");
  const journal = JSON.parse(await fs.readFile(journalPath, "utf8")) as {
    entries: MigrationJournalEntry[];
  };

  const files = await Promise.all(
    journal.entries.map(async (entry) => {
      const migrationPath = path.join(migrationsFolder, `${entry.tag}.sql`);
      const sql = await fs.readFile(migrationPath, "utf8");
      return {
        tag: entry.tag,
        folderMillis: entry.when,
        hash: createHash("sha256").update(sql).digest("hex"),
        statements: sql
          .split("--> statement-breakpoint")
          .map((statement) => statement.trim())
          .filter(Boolean),
      } satisfies MigrationFile;
    }),
  );

  return files.sort((left, right) => left.folderMillis - right.folderMillis);
}

async function ensureMigrationTable(pool: Pool) {
  await pool.query(`CREATE SCHEMA IF NOT EXISTS "${MIGRATIONS_SCHEMA}"`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "${MIGRATIONS_SCHEMA}"."${MIGRATIONS_TABLE}" (
      id SERIAL PRIMARY KEY,
      hash TEXT NOT NULL,
      created_at BIGINT
    )
  `);
}

async function hasLegacySchema(pool: Pool) {
  const result = await pool.query<{ exists: boolean }>(`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = 'users'
    ) AS exists
  `);

  return Boolean(result.rows[0]?.exists);
}

async function getLatestAppliedMigration(pool: Pool) {
  const result = await pool.query<{ created_at: string | number | null }>(
    `SELECT created_at
     FROM "${MIGRATIONS_SCHEMA}"."${MIGRATIONS_TABLE}"
     ORDER BY created_at DESC
     LIMIT 1`,
  );

  const createdAt = result.rows[0]?.created_at;
  if (createdAt === null || createdAt === undefined) {
    return null;
  }

  return Number(createdAt);
}

async function markMigrationAsApplied(pool: Pool, migration: MigrationFile) {
  await pool.query(
    `INSERT INTO "${MIGRATIONS_SCHEMA}"."${MIGRATIONS_TABLE}" ("hash", "created_at")
     VALUES ($1, $2)`,
    [migration.hash, migration.folderMillis],
  );
}

async function applyMigration(pool: Pool, migration: MigrationFile) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const statement of migration.statements) {
      await client.query(statement);
    }
    await client.query(
      `INSERT INTO "${MIGRATIONS_SCHEMA}"."${MIGRATIONS_TABLE}" ("hash", "created_at")
       VALUES ($1, $2)`,
      [migration.hash, migration.folderMillis],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function applyMigrations(pool: Pool) {
  // One-shot maintenance escape hatch. Set RESET_DATABASE_ON_BOOT=true to drop
  // every table and re-apply the baseline from scratch (used for a demo reset).
  // MUST be turned back off afterwards, otherwise every restart wipes data.
  // In production it is inert by design: a stray flag in the environment must
  // never be able to destroy a live database.
  if (process.env.RESET_DATABASE_ON_BOOT === "true") {
    if (process.env.NODE_ENV === "production") {
      logServerEvent({
        category: "db",
        action: "reset_on_boot_blocked",
        level: "error",
        meta: { reason: "RESET_DATABASE_ON_BOOT is ignored when NODE_ENV=production" },
      });
    } else {
      logServerEvent({
        category: "db",
        action: "reset_on_boot",
        level: "warn",
      });
      await pool.query("DROP SCHEMA IF EXISTS public CASCADE");
      await pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE");
      await pool.query("CREATE SCHEMA public");
    }
  }

  await ensureMigrationTable(pool);

  const migrations = await readMigrationFiles();
  if (migrations.length === 0) {
    return;
  }

  const latestApplied = await getLatestAppliedMigration(pool);
  if (latestApplied === null && (await hasLegacySchema(pool))) {
    // A pre-migration database (tables already exist but the journal is empty)
    // cannot be trusted to match the current migration set. Blindly marking
    // every migration as applied used to skip real schema changes silently.
    // It now requires an explicit, one-off operator decision.
    if (process.env.ALLOW_LEGACY_SCHEMA_BASELINE !== "true") {
      throw new Error(
        "Legacy schema detected (public.users exists) without migration history. " +
          "Run the migrations against a clean database, or set " +
          "ALLOW_LEGACY_SCHEMA_BASELINE=true once to baseline an existing deployment.",
      );
    }

    logServerEvent({
      category: "db",
      action: "legacy_schema_baselined",
      level: "warn",
      meta: { migrations: migrations.length },
    });

    for (const migration of migrations) {
      await markMigrationAsApplied(pool, migration);
    }
    return;
  }

  for (const migration of migrations) {
    if (latestApplied !== null && latestApplied >= migration.folderMillis) {
      continue;
    }

    await applyMigration(pool, migration);
  }
}

interface MigrationOptions {
  /**
   * `true` (dedicated start script): block until the lock is free, so the
   * migrations are definitely applied before the server starts.
   * `false` (boot hook): try once and skip if another process is already
   * migrating, so a replica never hangs waiting on a peer.
   */
  waitForLock?: boolean;
}

/**
 * Applies pending migrations exactly once per database, guarded by a Postgres
 * advisory lock so concurrent replicas or a boot hook and the start script
 * cannot race. Never call this from a request path: it belongs to startup.
 */
export async function runDatabaseMigrations(pool: Pool, options: MigrationOptions = {}) {
  const waitForLock = options.waitForLock ?? false;

  let lockClient: PoolClient | null = null;
  let locked = false;

  try {
    lockClient = await pool.connect();

    if (waitForLock) {
      await lockClient.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);
      locked = true;
    } else {
      const result = await lockClient.query<{ locked: boolean }>(
        "SELECT pg_try_advisory_lock($1) AS locked",
        [MIGRATION_LOCK_KEY],
      );
      locked = Boolean(result.rows[0]?.locked);
      if (!locked) {
        // Another process is already applying migrations; it will finish them.
        logServerEvent({
          category: "db",
          action: "migration_lock_skipped",
          level: "info",
        });
        return;
      }
    }

    await applyMigrations(pool);
  } catch (error) {
    logServerEvent({
      category: "db",
      action: "migration_failed",
      level: "error",
      meta: {
        error: error instanceof Error ? error.message : "unknown",
      },
    });
    throw error;
  } finally {
    if (lockClient) {
      if (locked) {
        try {
          await lockClient.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_KEY]);
        } catch {
          // Releasing the pooled connection also releases a session-level lock.
        }
      }
      lockClient.release();
    }
  }
}
