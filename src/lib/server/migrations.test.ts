import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pool } from "pg";

const { readFileMock, logServerEventMock } = vi.hoisted(() => ({
  readFileMock: vi.fn(),
  logServerEventMock: vi.fn(),
}));

vi.mock("fs", () => ({
  promises: { readFile: readFileMock },
}));

vi.mock("@/lib/server/observability", () => ({
  logServerEvent: logServerEventMock,
}));

import { runDatabaseMigrations } from "./migrations";

interface FakeOptions {
  legacy?: boolean;
  latest?: number | null;
  lockAcquired?: boolean;
}

function createFakePool(options: FakeOptions = {}) {
  const statements: string[] = [];

  const query = vi.fn(async (text: unknown) => {
    const sql = String(text);
    statements.push(sql);

    if (sql.includes("pg_try_advisory_lock")) {
      return { rows: [{ locked: options.lockAcquired ?? true }] };
    }
    if (sql.includes("pg_advisory_lock")) {
      return { rows: [] };
    }
    if (sql.includes("information_schema.tables")) {
      return { rows: [{ exists: options.legacy ?? false }] };
    }
    if (sql.includes("SELECT created_at")) {
      const latest = options.latest;
      return { rows: latest === null || latest === undefined ? [] : [{ created_at: latest }] };
    }
    return { rows: [] };
  });

  const client = { query, release: vi.fn() };
  const pool = {
    connect: vi.fn(async () => client),
    query: vi.fn((text: unknown) => query(text)),
  };

  return { pool: pool as unknown as Pool, statements };
}

function readsJournalAndOneMigration() {
  readFileMock.mockImplementation(async (filePath: unknown) => {
    const value = String(filePath);
    if (value.endsWith("_journal.json")) {
      return JSON.stringify({
        entries: [{ idx: 0, when: 1000, tag: "0000_init", breakpoints: true }],
      });
    }
    return "CREATE TABLE demo (id int);";
  });
}

describe("runDatabaseMigrations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    readsJournalAndOneMigration();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("serialises on the advisory lock", async () => {
    const { pool, statements } = createFakePool({ latest: 2000 });

    await runDatabaseMigrations(pool);

    expect(statements).toContain("SELECT pg_try_advisory_lock($1) AS locked");
  });

  it("blocks on the advisory lock when waitForLock is requested", async () => {
    const { pool, statements } = createFakePool({ latest: 2000 });

    await runDatabaseMigrations(pool, { waitForLock: true });

    expect(statements).toContain("SELECT pg_advisory_lock($1)");
  });

  it("does nothing when another process already holds the lock", async () => {
    const { pool, statements } = createFakePool({ lockAcquired: false });

    await runDatabaseMigrations(pool);

    expect(statements.some((sql) => sql.includes("CREATE SCHEMA IF NOT EXISTS"))).toBe(false);
    expect(logServerEventMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "migration_lock_skipped" })
    );
  });

  it("ignores RESET_DATABASE_ON_BOOT in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESET_DATABASE_ON_BOOT", "true");
    const { pool, statements } = createFakePool({ latest: 2000 });

    await runDatabaseMigrations(pool);

    expect(statements.some((sql) => sql.includes("DROP SCHEMA"))).toBe(false);
    expect(logServerEventMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "reset_on_boot_blocked" })
    );
  });

  it("honours RESET_DATABASE_ON_BOOT outside production", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("RESET_DATABASE_ON_BOOT", "true");
    const { pool, statements } = createFakePool({ latest: 2000 });

    await runDatabaseMigrations(pool);

    expect(statements.some((sql) => sql.includes("DROP SCHEMA IF EXISTS public"))).toBe(true);
  });

  it("refuses to baseline a legacy schema without an explicit opt-in", async () => {
    vi.stubEnv("ALLOW_LEGACY_SCHEMA_BASELINE", "");
    const { pool, statements } = createFakePool({ legacy: true, latest: null });

    await expect(runDatabaseMigrations(pool)).rejects.toThrow(/Legacy schema/i);
    expect(statements.some((sql) => sql.includes("INSERT INTO"))).toBe(false);
  });

  it("baselines a legacy schema only when explicitly allowed", async () => {
    vi.stubEnv("ALLOW_LEGACY_SCHEMA_BASELINE", "true");
    const { pool, statements } = createFakePool({ legacy: true, latest: null });

    await runDatabaseMigrations(pool);

    expect(
      statements.some(
        (sql) =>
          sql.includes("INSERT INTO") && sql.includes('"__drizzle_migrations"')
      )
    ).toBe(true);
  });

  it("applies pending migrations", async () => {
    const { pool, statements } = createFakePool({ latest: null });

    await runDatabaseMigrations(pool);

    expect(statements).toContain("BEGIN");
    expect(statements).toContain("CREATE TABLE demo (id int);");
    expect(statements).toContain("COMMIT");
  });
});
