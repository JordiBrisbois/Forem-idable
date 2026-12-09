import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { refreshOfferStats } from "@/lib/server/stats/repository";
import { notifyStatsChanged } from "@/lib/server/realtimePublishers";
import { captureServerException } from "@/lib/server/observability/sentry";

export const dynamic = "force-dynamic";

/**
 * Recomputes the statistics snapshot without waiting for the next sync.
 *
 * Admin-only: the aggregation is cheap, but a public route would let anyone
 * trigger it in a loop.
 */
export const POST = withSessionHandler(
  { access: "admin", fallbackMessage: "Impossible de recalculer les statistiques." },
  async () => {
    try {
      const snapshot = await refreshOfferStats();
      void notifyStatsChanged();
      return NextResponse.json({
        ok: true,
        day: snapshot.day,
        totalOffers: snapshot.totalOffers,
        computedAt: snapshot.computedAt,
      });
    } catch (error) {
      void captureServerException(error, {
        category: "stats",
        action: "manual_refresh_failed",
        route: "/api/admin/stats/refresh",
      });
      return NextResponse.json(
        { ok: false, error: error instanceof Error ? error.message : "unknown" },
        { status: 502 }
      );
    }
  }
);
