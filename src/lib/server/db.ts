import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { runtimeConfig } from "@/config/runtime";
import { logServerEvent } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import * as schema from "@/lib/server/schema";

declare global {
  var __foremIdablePool: Pool | undefined;
  var __foremIdableOrm: NodePgDatabase<typeof schema> | undefined;
}

const connectionString = process.env.DATABASE_URL?.trim() || "";

function getSslConfig() {
  const sslMode = process.env.DB_SSL_MODE?.trim().toLowerCase() ?? "disable";
  if (sslMode === "disable" || !sslMode) {
    return undefined;
  }

  const caFromBase64 = process.env.DB_SSL_CA_BASE64?.trim();
  const caFromPem = process.env.DB_SSL_CA_PEM?.trim();
  const ca = caFromBase64
    ? Buffer.from(caFromBase64, "base64").toString("utf8")
    : caFromPem || undefined;

  return {
    rejectUnauthorized: true,
    ca,
  };
}

function connectTimeoutMillis() {
  const raw = Number(process.env.DB_CONNECT_TIMEOUT_MS ?? "5000");
  return Number.isFinite(raw) && raw > 0 ? raw : 5000;
}

// Expected during a Postgres restart or upgrade: the server closes the
// connection itself (57P01), crashes (57P02) or is still starting up (57P03).
// Those are operational, not bugs: warn and keep them out of GlitchTip.
const EXPECTED_POOL_ERROR_CODES = new Set(["57P01", "57P02", "57P03"]);

function isExpectedPoolError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && EXPECTED_POOL_ERROR_CODES.has(code);
}

function createPool() {
  if (!connectionString) return null;

  const pool = new Pool({
    connectionString,
    // Production runs on the private Coolify Docker network by default,
    // so SSL is disabled unless explicitly requested for an external database.
    ssl: getSslConfig(),
    // Bound the connect attempt: the boot migration must fail fast (and the
    // server keep starting) when the database is not reachable yet, instead of
    // hanging on the default unlimited connect.
    connectionTimeoutMillis: connectTimeoutMillis(),
  });

  // An idle client that loses its connection (database restart, failover,
  // network blip) emits an 'error' event on the pool. Without a listener, Node
  // turns that into an uncaughtException and the process dies — which is what a
  // Postgres restart used to do to this app. Logging it keeps the process alive
  // and the pool reconnects on the next query.
  pool.on("error", (error) => {
    const expected = isExpectedPoolError(error);
    logServerEvent({
      category: "db",
      action: "pool_error",
      level: expected ? "warn" : "error",
      meta: { error: error instanceof Error ? error.message : String(error) },
    });
    if (!expected) {
      void captureServerException(error, {
        category: "db",
        action: "pool_error",
      });
    }
  });

  function getStatementPreview(query: unknown) {
    if (typeof query === "string") {
      return query.trim().split(/\s+/).slice(0, 4).join(" ");
    }

    if (query && typeof query === "object" && "text" in query && typeof query.text === "string") {
      return query.text.trim().split(/\s+/).slice(0, 4).join(" ");
    }

    return "unknown";
  }

  const originalQuery = pool.query.bind(pool);
  const slowQueryThresholdMs = Number(process.env.DB_SLOW_QUERY_MS ?? "200");
  pool.query = (async (...args: Parameters<typeof originalQuery>) => {
    const start = performance.now();

    try {
      const result = await originalQuery(...args);
      const statement = getStatementPreview(args[0]);
      const durationMs = performance.now() - start;

      if (durationMs >= slowQueryThresholdMs) {
        logServerEvent({
          category: "db",
          action: "slow_query",
          level: "warn",
          durationMs,
          meta: {
            statement,
            thresholdMs: slowQueryThresholdMs,
          },
          timing: true,
        });
      }

      return result;
    } catch (error) {
      const statement = getStatementPreview(args[0]);

      logServerEvent({
        category: "db",
        action: "query",
        level: "error",
        durationMs: performance.now() - start,
        meta: {
          statement,
          thresholdMs: slowQueryThresholdMs,
          error: error instanceof Error ? error.message : "unknown",
        },
        timing: true,
      });

      throw error;
    }
  }) as typeof pool.query;

  return pool;
}

const _db = globalThis.__foremIdablePool ?? createPool();

/**
 * The database pool. Typed as non-null because every production code path
 * calls ensureDatabase() before use, which throws if the pool could not be
 * created (e.g. DATABASE_URL missing). In tests the pool may be mocked.
 */
export const db = _db as Pool;
export const orm =
  globalThis.__foremIdableOrm ?? (_db ? drizzle(_db, { schema, casing: "snake_case" }) : null);

if (_db && !globalThis.__foremIdablePool) {
  globalThis.__foremIdablePool = _db;
}

if (orm && !globalThis.__foremIdableOrm) {
  globalThis.__foremIdableOrm = orm;
}

/**
 * Asserts the pool exists. Migrations are intentionally NOT run here: they are
 * applied once at startup (see `instrumentation.ts` and
 * `scripts/start-with-migrate.mjs`), guarded by an advisory lock. Keeping them
 * out of the request path means a cold container never races a migration inside
 * an HTTP handler.
 */
export async function pingDatabase(): Promise<void> {
  await db.query("SELECT 1");
}

export function ensureDatabase(): void {
  if (!_db) {
    throw new Error("Database unavailable");
  }
}

// Start background scout worker only when explicitly enabled.
// Never start during build or test to avoid side effects.
if (
  typeof process !== "undefined" &&
  process.env.NODE_ENV !== "test" &&
  process.env.SCOUT_WORKER_ENABLED === "1" &&
  runtimeConfig.features.jobSearch
) {
  import("@/lib/server/scoutWorker")
    .then(({ startScoutWorker }) => {
      startScoutWorker();
    })
    .catch(() => {});
}
