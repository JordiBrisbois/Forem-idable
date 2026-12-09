import { NextResponse } from "next/server";
import { z } from "zod";
import { contractTypeSchema } from "@/lib/contractType.schema";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { needsInitialSync, searchOffers } from "@/lib/server/offers/repository";
import { suggestKeywords } from "@/lib/server/offers/taxonomy";
import { logServerEvent } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

export const dynamic = "force-dynamic";

const MAX_RESULTS_PER_PAGE = 100;
const MAX_OFFSET = 9900;

const locationSchema = z.object({
  id: z.string().max(40).optional(),
  name: z.string().min(1).max(120),
  type: z.enum(["Pays", "Régions", "Provinces", "Arrondissements", "Communes", "Localités"]),
  postalCode: z.string().max(10).optional(),
  code: z.string().max(10).optional(),
});

const searchBodySchema = z.object({
  keywords: z.array(z.string().min(1).max(80)).max(10).optional(),
  booleanMode: z.enum(["AND", "OR"]).optional(),
  contractTypes: z.array(contractTypeSchema).max(12).optional(),
  locations: z.array(locationSchema).max(10).optional(),
  regimes: z.array(z.string().min(1).max(60)).max(5).optional(),
  sectors: z.array(z.string().min(1).max(120)).max(5).optional(),
  languages: z.array(z.string().min(1).max(40)).max(5).optional(),
  experience: z.array(z.string().min(1).max(80)).max(10).optional(),
  education: z.array(z.string().min(1).max(120)).max(10).optional(),
  remote: z.boolean().optional(),
  sort: z.enum(["date", "relevance"]).optional(),
  near: z
    .object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      radiusKm: z.number().min(1).max(200),
    })
    .optional(),
  goal: z.enum(["job", "internship"]).optional(),
  limit: z.number().int().min(1).max(MAX_RESULTS_PER_PAGE).optional(),
  offset: z.number().int().min(0).max(MAX_OFFSET).optional(),
});

/**
 * Searches the local mirror of the Forem offers dataset.
 *
 * This route never calls ODWB: the mirror is refreshed by the sync worker, which
 * is what removes the shared upstream quota from the search path entirely.
 */
export async function POST(request: Request) {
  const rateLimit = await checkRateLimit({
    scope: "offers-search",
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Réessayez dans quelques instants.", reason: "rate_limited" },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête invalide." }, { status: 400 });
  }

  const parsed = searchBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Paramètres de recherche invalides." },
      { status: 400 }
    );
  }

  try {
    const criteria = {
      keywords: parsed.data.keywords,
      booleanMode: parsed.data.booleanMode,
      contractTypes: parsed.data.contractTypes,
      locations: parsed.data.locations,
      regimes: parsed.data.regimes,
      sectors: parsed.data.sectors,
      languages: parsed.data.languages,
      experience: parsed.data.experience,
      education: parsed.data.education,
      remote: parsed.data.remote,
      sort: parsed.data.sort,
      near: parsed.data.near,
      goal: parsed.data.goal,
      limit: parsed.data.limit ?? MAX_RESULTS_PER_PAGE,
      offset: parsed.data.offset ?? 0,
    };

    let result = await searchOffers(criteria);
    let fuzzyApplied = false;

    // Only when the exact/expanded search found nothing: a typo should still
    // produce nearby offers, without polluting normal results with trigrams.
    if (result.total === 0 && (parsed.data.keywords?.length ?? 0) > 0) {
      const fuzzy = await searchOffers({ ...criteria, fuzzy: true });
      if (fuzzy.total > 0) {
        result = fuzzy;
        fuzzyApplied = true;
      }
    }

    // An empty mirror means the first sync has not landed yet: say so, instead
    // of pretending the search legitimately returned nothing.
    if (result.total === 0 && (await needsInitialSync())) {
      return NextResponse.json(
        { jobs: [], total: 0, indexing: true },
        { headers: { "x-offers-source": "mirror" } }
      );
    }

    const suggestions =
      result.total === 0 ? suggestKeywords(parsed.data.keywords ?? []) : [];

    return NextResponse.json(
      { ...result, suggestions, fuzzy: fuzzyApplied },
      { headers: { "x-offers-source": "mirror" } }
    );
  } catch (error) {
    // The mirror is a database read: a failure here is ours, not the provider's.
    logServerEvent({
      category: "offers",
      action: "search_failed",
      level: "error",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    void captureServerException(error, {
      category: "offers",
      action: "search_failed",
      route: "/api/offers/search",
    });
    return NextResponse.json(
      { error: "Service d'offres indisponible.", reason: "unavailable" },
      { status: 503 }
    );
  }
}
