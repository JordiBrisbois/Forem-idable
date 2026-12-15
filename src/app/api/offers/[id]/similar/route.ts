import { NextResponse } from "next/server";
import { isValidForemOfferId } from "@/lib/forem";
import { getSimilarOffers } from "@/lib/server/offers/repository";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { logServerEvent, withRouteContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

export const dynamic = "force-dynamic";

/** Similar offers for the panel and the public page, read from the mirror. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return withRouteContext(request, "/api/offers/[id]/similar", () => handleGet(context));
}

async function handleGet(context: { params: Promise<{ id: string }> }) {
  const rateLimit = await checkRateLimit({
    scope: "offer-similar",
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!id || !isValidForemOfferId(id)) {
    return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
  }

  try {
    const jobs = await getSimilarOffers(id, 3);
    return NextResponse.json({ jobs }, { headers: { "cache-control": "public, max-age=300" } });
  } catch (error) {
    logServerEvent({
      category: "offers",
      action: "similar_failed",
      level: "error",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    void captureServerException(error, {
      category: "offers",
      action: "similar_failed",
      route: "/api/offers/[id]/similar",
    });
    return NextResponse.json({ error: "Offres similaires indisponibles." }, { status: 503 });
  }
}
