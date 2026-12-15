import { logServerEvent } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";
import { refreshOfferStats } from "@/lib/server/stats/repository";
import {
  deleteOffersSyncedBefore,
  markSyncFailed,
  markSyncStarted,
  markSyncSucceeded,
  rebuildOfferSearchNeighbors,
  upsertOffers,
} from "./repository";
import { fetchAllOdwbOffers } from "./sources/odwb";
import type { OffersFetch } from "./sources/types";

export type { OffersFetch } from "./sources/types";

export interface SyncOptions {
  /** Injected in tests; defaults to the real ODWB export fetch. */
  fetchOffers?: OffersFetch;
}

export interface SyncResult {
  recordsSynced: number;
  removed: number;
}

/**
 * Replaces the local mirror with a fresh copy of the ODWB dataset.
 *
 * The dataset is read in one export call (Opendatasoft caps `/records` at an
 * offset of 10 000, below the dataset size), then upserted in chunks. Pruning
 * happens only after the whole snapshot has been written: a failed run must
 * never delete offers that simply were not fetched.
 */
export async function runOffersSync(options: SyncOptions = {}): Promise<SyncResult> {
  const fetchOffers = options.fetchOffers ?? fetchAllOdwbOffers;
  const startedAt = new Date();

  await markSyncStarted(startedAt);
  logServerEvent({ category: "offers", action: "sync_started" });

  try {
    const { offers } = await fetchOffers();

    if (offers.length === 0) {
      throw new Error("ODWB export returned no offers");
    }

    const recordsSynced = await upsertOffers(offers, startedAt);
    const removed = await deleteOffersSyncedBefore(startedAt);

    await markSyncSucceeded(new Date(), recordsSynced);

    // The neighbour lexicon follows the mirror; a failure must not fail the sync.
    await rebuildOfferSearchNeighbors().catch((error: unknown) => {
      logServerEvent({
        category: "offers",
        action: "neighbors_refresh_failed",
        level: "warn",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "offers",
        action: "neighbors_refresh_failed",
        worker: "offers",
      });
    });

    // The stats page reads precomputed snapshots; a stats failure must never
    // fail the sync itself.
    await refreshOfferStats().catch((error: unknown) => {
      logServerEvent({
        category: "stats",
        action: "refresh_failed",
        level: "warn",
        meta: { error: error instanceof Error ? error.message : "unknown" },
      });
      void captureServerException(error, {
        category: "stats",
        action: "refresh_failed",
        worker: "offers",
      });
    });

    logServerEvent({
      category: "offers",
      action: "sync_succeeded",
      meta: { recordsSynced, removed },
    });

    return { recordsSynced, removed };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    await markSyncFailed(new Date(), message);
    logServerEvent({
      category: "offers",
      action: "sync_failed",
      level: "error",
      meta: { message },
    });
    throw error;
  }
}
