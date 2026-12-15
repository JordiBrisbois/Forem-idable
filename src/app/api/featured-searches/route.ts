import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { listActiveFeaturedSearches } from "@/lib/server/featuredSearches";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

export async function GET(request: Request) {
  return withRequestContext(request, () => handleGet());
}

async function handleGet() {
  try {
    const rateLimit = await checkRateLimit({
      scope: "featured-searches",
      limit: 60,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Trop de requêtes. Réessayez dans quelques instants." },
        { status: 429 },
      );
    }
    const featuredSearches = await listActiveFeaturedSearches();
    return NextResponse.json({ featuredSearches });
  } catch (error) {
    logServerEvent({
      category: "offers",
      action: "featured_searches_failed",
      level: "error",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    void captureServerException(error, {
      category: "offers",
      action: "featured_searches_failed",
      route: "/api/featured-searches",
    });
    return NextResponse.json(
      { error: "Chargement des recherches mises en avant impossible." },
      { status: 500 },
    );
  }
}
