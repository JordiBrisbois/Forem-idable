import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { relatedConceptsForKeywords } from "@/lib/server/offers/taxonomy";
import { withRequestContext } from "@/lib/server/observability";

const bodySchema = z.object({
  keywords: z.array(z.string().min(1).max(80)).max(10).optional(),
});

/** Related search suggestions for the current keywords (no database call). */
export async function POST(request: Request) {
  return withRequestContext(request, () => handlePost(request));
}

async function handlePost(request: Request) {
  const limited = await checkRateLimit({
    scope: "offers-related",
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
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  return NextResponse.json({
    related: relatedConceptsForKeywords(parsed.data.keywords ?? []),
  });
}
