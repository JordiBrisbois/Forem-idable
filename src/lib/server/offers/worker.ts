import { logServerEvent } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { isMirrorFresh } from "./repository";
import { nextRunAfter, retryDelayFor } from "./schedule";
import { OffersSourceError } from "./sources/types";
import { runOffersSync } from "./sync";

const DEFAULT_INTERVAL_HOURS = 12;
const DEFAULT_RETRY_MINUTES = 10;
const MINUTE_MS = 60 * 1000;

declare global {
  var __offersSyncTimer: ReturnType<typeof setTimeout> | undefined;
  var __offersSyncInFlight: boolean | undefined;
}

function positiveEnv(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

function intervalMs(): number {
  return positiveEnv("OFFERS_SYNC_INTERVAL_HOURS", DEFAULT_INTERVAL_HOURS) * 60 * MINUTE_MS;
}

function retryMs(): number {
  return positiveEnv("OFFERS_SYNC_RETRY_MINUTES", DEFAULT_RETRY_MINUTES) * MINUTE_MS;
}

/**
 * Keeps the offers mirror fresh.
 *
 * Opt-out (`OFFERS_SYNC_ENABLED=0`) rather than opt-in: search reads only the
 * mirror, so an instance that never syncs has an empty search.
 *
 * A failed run keeps the existing rows. A shared-quota 429 retries when the
 * upstream counter resets (advertised in the response); any other failure
 * retries after `OFFERS_SYNC_RETRY_MINUTES` (10 by default) instead of waiting
 * for the full interval.
 */
export function startOffersSyncWorker(): void {
  if (process.env.NODE_ENV === "test" || process.env.NEXT_PHASE === "phase-production-build") {
    return;
  }
  if (process.env.OFFERS_SYNC_ENABLED === "0") {
    logServerEvent({ category: "offers", action: "sync_worker_disabled" });
    return;
  }
  if (globalThis.__offersSyncTimer) {
    return;
  }

  const schedule = (delayMs: number) => {
    globalThis.__offersSyncTimer = setTimeout(() => void tick(), delayMs);
    globalThis.__offersSyncTimer.unref?.();
  };

  const scheduleNext = () => {
    const delay = nextRunAfter(new Date(), intervalMs()).getTime() - Date.now();
    schedule(delay);
  };

  const tick = async () => {
    if (globalThis.__offersSyncInFlight) {
      schedule(retryMs());
      return;
    }
    globalThis.__offersSyncInFlight = true;

    try {
      const result = await runOffersSync();
      logServerEvent({ category: "offers", action: "sync_tick_done", meta: { ...result } });
      // Back on the daily anchor (just after the upstream counter resets).
      scheduleNext();
    } catch (error) {
      const retryAt = error instanceof OffersSourceError ? error.retryAt : undefined;
      const delayMs = retryDelayFor(new Date(), retryAt, retryMs());
      // A shared-quota 429 is an expected upstream condition, not a defect: it
      // is already logged and must not flood the error tracker on every retry.
      const rateLimited = error instanceof OffersSourceError && error.kind === "rate-limited";

      logServerEvent({
        category: "offers",
        action: "sync_tick_failed",
        level: "warn",
        meta: {
          error: error instanceof Error ? error.message : "unknown",
          retryInMinutes: Math.round(delayMs / MINUTE_MS),
        },
      });
      if (!rateLimited) {
        void captureServerException(error, {
          category: "offers",
          action: "sync_tick_failed",
          worker: "offers",
        });
      }
      schedule(delayMs);
    } finally {
      globalThis.__offersSyncInFlight = false;
    }
  };

  // Sync now unless the mirror is fresh: an empty or half-synced mirror must
  // not wait for the next daily slot. The anchored slot is the fallback, and it
  // sits right after the dataset quota resets.
  void isMirrorFresh(intervalMs())
    .then((fresh) => {
      if (fresh) {
        scheduleNext();
      } else {
        void tick();
      }
    })
    .catch(() => void tick());

  logServerEvent({
    category: "offers",
    action: "sync_worker_started",
    meta: {
      intervalHours: intervalMs() / (60 * MINUTE_MS),
      retryMinutes: retryMs() / MINUTE_MS,
    },
  });
}

/** Test helper. */
export function stopOffersSyncWorkerForTests(): void {
  if (globalThis.__offersSyncTimer) {
    clearTimeout(globalThis.__offersSyncTimer);
    globalThis.__offersSyncTimer = undefined;
  }
}
