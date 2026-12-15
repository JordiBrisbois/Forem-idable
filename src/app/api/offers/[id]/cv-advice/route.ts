import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { isValidForemOfferId } from "@/lib/forem";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { captureServerException } from "@/lib/server/observability/sentry";
import {
  CvAiError,
  CvOfferNotFoundError,
  CvProfileRequiredError,
  CvQuotaError,
  adviseOnOffer,
} from "@/lib/server/cv/service";

export const runtime = "nodejs";
export const maxDuration = 90;

const bodySchema = z.object({
  includeLetter: z.boolean().default(false),
  profileId: z.number().int().positive().optional(),
});

export const POST = withSessionHandler(
  {
    access: "user",
    body: bodySchema,
    bodyErrorMessage: "Requête invalide.",
    fallbackMessage: "Impossible d'analyser ce CV.",
  },
  async ({ user, params, body }) => {
    const offerId = String(params.id ?? "");
    if (!isValidForemOfferId(offerId)) {
      return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
    }

    const rateLimit = await checkRateLimit({
      scope: "cv-advice",
      limit: 10,
      windowMs: 60 * 1000,
      identifier: String(user.id),
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Trop d'analyses. Réessayez dans une minute." },
        { status: 429 },
      );
    }

    try {
      const result = await adviseOnOffer({
        userId: user.id,
        offerId,
        profileId: body.profileId,
        includeLetter: body.includeLetter,
      });
      return NextResponse.json(result);
    } catch (error) {
      if (error instanceof CvProfileRequiredError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (error instanceof CvOfferNotFoundError) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
      if (error instanceof CvQuotaError) {
        return NextResponse.json({ error: error.message }, { status: 429 });
      }
      if (error instanceof CvAiError) {
        void captureServerException(error, {
          category: "cv",
          action: `ai_${error.code}`,
          route: "/api/offers/[id]/cv-advice",
        });
        const status = error.code === "not_configured" ? 503 : 502;
        return NextResponse.json({ error: error.message }, { status });
      }
      throw error;
    }
  },
);
