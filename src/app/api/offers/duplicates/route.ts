import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { getDuplicateOffers } from "@/lib/server/offers/repository";
import { logServerEvent, withRequestContext } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

const bodySchema = z.object({
  key: z.string().regex(/^[a-f0-9]{32}$/i, "Clé invalide."),
});

/** Offers grouped under one duplicate key, newest first. */
export async function POST(request: Request) {
  return withRequestContext(request, () => handlePost(request));
}

async function handlePost(request: Request) {
  const limited = await checkRateLimit({
    scope: "offers-duplicates",
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!limited.allowed) {
    return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps invalide." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Clé invalide." }, { status: 400 });
  }

  try {
    return NextResponse.json({ jobs: await getDuplicateOffers(parsed.data.key) });
  } catch (error) {
    logServerEvent({
      category: "offers",
      action: "duplicates_failed",
      level: "error",
      meta: { error: error instanceof Error ? error.message : "unknown" },
    });
    void captureServerException(error, {
      category: "offers",
      action: "duplicates_failed",
      route: "/api/offers/duplicates",
    });
    return NextResponse.json({ error: "Offres indisponibles." }, { status: 503 });
  }
}
