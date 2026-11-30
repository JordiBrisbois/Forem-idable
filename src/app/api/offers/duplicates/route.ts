import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { getDuplicateOffers } from "@/lib/server/offers/repository";

const bodySchema = z.object({
  key: z.string().regex(/^[a-f0-9]{32}$/i, "Clé invalide."),
});

/** Offers grouped under one duplicate key, newest first. */
export async function POST(request: Request) {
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

  return NextResponse.json({ jobs: await getDuplicateOffers(parsed.data.key) });
}
