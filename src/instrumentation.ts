import * as Sentry from "@sentry/nextjs";

export async function register() {
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";

  if (!isBuild && process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (!isBuild && process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }

  if (isBuild) {
    return;
  }

  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertServerEnv } = await import("@/config/env");
    assertServerEnv();

    // Apply pending migrations once per boot, out of the request path, under an
    // advisory lock shared with scripts/start-with-migrate.mjs. A failure is
    // logged but must not stop the server from starting: the health check and
    // non-database pages still need to answer, and a later restart retries.
    const { db } = await import("@/lib/server/db");
    const { runDatabaseMigrations } = await import("@/lib/server/migrations");
    const { logServerEvent } = await import("@/lib/server/observability");
    try {
      await runDatabaseMigrations(db);
    } catch (error) {
      logServerEvent({
        category: "db",
        action: "boot_migration_failed",
        level: "error",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      const { captureServerException } = await import(
        "@/lib/server/observability/sentry"
      );
      void captureServerException(error, {
        category: "db",
        action: "boot_migration_failed",
      });
    }

    // Keeps the local Forem offers mirror fresh; search reads only that mirror.
    const { startOffersSyncWorker } = await import("@/lib/server/offers/worker");
    startOffersSyncWorker();

    // Daily "new offers" digest for saved searches (opt-out, needs Resend).
    const { startAlertsWorker } = await import("@/lib/server/alerts/worker");
    startAlertsWorker();
  }
}

// Captures server component, proxy and uncaught request errors. No-op when
// observability is disabled (Sentry was never initialized).
export const onRequestError = Sentry.captureRequestError;
