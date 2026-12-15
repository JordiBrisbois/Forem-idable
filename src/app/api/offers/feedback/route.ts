import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { recordOfferFeedback } from "@/lib/server/offers/feedback";

const bodySchema = z.object({
  offerId: z.string().min(1).max(120),
  verdict: z.enum(["relevant", "irrelevant"]),
});

/** Relevance feedback for one offer, signed-in users only. */
export const POST = withSessionHandler(
  {
    access: "user",
    body: bodySchema,
    bodyErrorMessage: "Avis invalide.",
    fallbackMessage: "Enregistrement de l'avis impossible.",
  },
  async ({ user, body }) => {
    const limited = await checkRateLimit({
      scope: "offer-feedback",
      limit: 60,
      windowMs: 60 * 1000,
      identifier: String(user.id),
    });
    if (!limited.allowed) {
      return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
    }

    await recordOfferFeedback({
      userId: user.id,
      offerId: body.offerId,
      verdict: body.verdict,
    });

    return NextResponse.json({ ok: true });
  },
);
