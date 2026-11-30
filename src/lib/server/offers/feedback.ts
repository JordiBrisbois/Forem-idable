import { ensureDatabase, orm } from "@/lib/server/db";
import { offerSearchFeedback } from "@/lib/server/schema";

export const FEEDBACK_VERDICTS = ["relevant", "irrelevant"] as const;
export type FeedbackVerdict = (typeof FEEDBACK_VERDICTS)[number];

/** Upserts one verdict per user/offer pair. */
export async function recordOfferFeedback(input: {
  userId: number;
  offerId: string;
  verdict: FeedbackVerdict;
}): Promise<void> {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  await orm
    .insert(offerSearchFeedback)
    .values({
      userId: input.userId,
      offerId: input.offerId,
      verdict: input.verdict,
    })
    .onConflictDoUpdate({
      target: [offerSearchFeedback.userId, offerSearchFeedback.offerId],
      set: { verdict: input.verdict, updatedAt: new Date() },
    });
}
