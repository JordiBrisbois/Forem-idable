import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { poolOnMock, poolQueryMock, logServerEventMock, captureServerExceptionMock } =
  vi.hoisted(() => ({
    poolOnMock: vi.fn(),
    poolQueryMock: vi.fn(),
    logServerEventMock: vi.fn(),
    captureServerExceptionMock: vi.fn(),
  }));

vi.mock("pg", () => ({
  // A class, not an arrow function: `db.ts` calls `new Pool(...)`.
  Pool: class MockPool {
    on = poolOnMock;
    query = poolQueryMock;
  },
}));

vi.mock("@/lib/server/migrations", () => ({
  runDatabaseMigrations: vi.fn(),
}));

vi.mock("@/lib/server/observability", () => ({
  logServerEvent: logServerEventMock,
}));

vi.mock("@/lib/server/observability/sentry", () => ({
  captureServerException: captureServerExceptionMock,
}));

vi.mock("@/config/runtime", () => ({
  runtimeConfig: {
    app: { storageNamespace: "test" },
    features: { jobSearch: false },
  },
}));

/**
 * A Postgres restart closes idle clients, and `pg` reports that as an 'error'
 * event on the pool. Without a listener Node raises an uncaughtException and the
 * whole app process dies — this is the regression guard for that.
 */
describe("database pool", () => {
  let registeredEvent: unknown;
  let errorHandler: ((error: unknown) => void) | undefined;

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", "postgres://user:password@localhost:5432/app");
    delete (globalThis as { __foremIdablePool?: unknown }).__foremIdablePool;
    delete (globalThis as { __foremIdableOrm?: unknown }).__foremIdableOrm;
    vi.resetModules();

    await import("@/lib/server/db");

    const registration = poolOnMock.mock.calls.find(([event]) => event === "error");
    registeredEvent = registration?.[0];
    errorHandler = registration?.[1];
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    logServerEventMock.mockClear();
    captureServerExceptionMock.mockClear();
  });

  it("registers an error handler so a database restart cannot crash the process", () => {
    expect(registeredEvent).toBe("error");
    expect(errorHandler).toBeTypeOf("function");
  });

  it("downgrades an administrative shutdown to warn without reporting it", () => {
    const error = Object.assign(
      new Error("terminating connection due to administrator command"),
      { code: "57P01" }
    );

    errorHandler?.(error);

    expect(logServerEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "db",
        action: "pool_error",
        level: "warn",
      })
    );
    expect(captureServerExceptionMock).not.toHaveBeenCalled();
  });

  it("still reports unexpected pool errors", () => {
    const error = Object.assign(new Error("connection reset by peer"), {
      code: "08006",
    });

    errorHandler?.(error);

    expect(logServerEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "db",
        action: "pool_error",
        level: "error",
      })
    );
    expect(captureServerExceptionMock).toHaveBeenCalledWith(error, {
      category: "db",
      action: "pool_error",
    });
  });
});
