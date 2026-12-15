import {
  bigserial,
  bigint,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import { foremOffers } from "./offers";

/**
 * Explicit relevance feedback from signed-in users.
 *
 * One verdict per user and offer (upsert), so a changed opinion replaces the
 * previous one instead of inflating the aggregate. It is a product signal, not
 * an authorization input.
 */
export const offerSearchFeedback = pgTable(
  "offer_search_feedback",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    offerId: text("offer_id")
      .notNull()
      .references(() => foremOffers.offerId, { onDelete: "cascade" }),
    verdict: text("verdict").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userOfferIdx: uniqueIndex("offer_search_feedback_user_offer_idx").on(
      table.userId,
      table.offerId,
    ),
    offerIdx: index("offer_search_feedback_offer_idx").on(table.offerId),
  }),
);
