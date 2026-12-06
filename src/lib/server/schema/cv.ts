import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  bigserial,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./identity";

/**
 * The extracted text of a user's CV, never the original PDF.
 *
 * One profile per user in the MVP: uploading a new CV replaces it. The text is
 * server-only and deleted with the account.
 */
export const cvProfiles = pgTable(
  "cv_profiles",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull().default("Mon CV"),
    fileName: text("file_name").notNull(),
    contentHash: text("content_hash").notNull(),
    cvText: text("cv_text").notNull(),
    pageCount: integer("page_count").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    hashIdx: index("cv_profiles_hash_idx").on(table.contentHash),
    userHashUnique: uniqueIndex("cv_profiles_user_hash_unique").on(
      table.userId,
      table.contentHash
    ),
    userDefaultUnique: uniqueIndex("cv_profiles_user_default_unique")
      .on(table.userId)
      .where(sql`${table.isDefault} = true`),
  })
);

export interface CvAdviceResult {
  matchLevel: "strong" | "partial" | "weak";
  summary: string;
  strengths: Array<{ label: string; evidence: string }>;
  gaps: Array<{ label: string; advice: string }>;
  missingKeywords: string[];
  bulletRewrites: Array<{ before: string; after: string }>;
  advice: string[];
  coverLetter?: string;
}

/** Cached advice per user/offer/CV hash; avoids re-billing the same analysis. */
export const cvAdvices = pgTable(
  "cv_advices",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    offerId: text("offer_id").notNull(),
    profileId: bigint("profile_id", { mode: "number" }).references(() => cvProfiles.id, {
      onDelete: "cascade",
    }),
    profileHash: text("profile_hash").notNull(),
    result: jsonb("result").$type<CvAdviceResult>().notNull(),
    model: text("model").notNull(),
    includeLetter: boolean("include_letter").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    uniqueAdvice: uniqueIndex("cv_advices_user_offer_hash_idx").on(
      table.userId,
      table.offerId,
      table.profileHash,
      table.includeLetter
    ),
    userCreatedIdx: index("cv_advices_user_created_idx").on(table.userId, table.createdAt),
  })
);

/** One row per successful analysis; quotas are counted from this table. */
export const cvUsage = pgTable(
  "cv_usage",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    offerId: text("offer_id").notNull(),
    model: text("model").notNull().default(""),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    costUsd: real("cost_usd").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userCreatedIdx: index("cv_usage_user_created_idx").on(table.userId, table.createdAt),
  })
);

/** Admin-managed plan ceilings. Hard global caps remain in env. */
export const aiPlanLimits = pgTable("ai_plan_limits", {
  plan: text("plan").primaryKey(),
  dailyLimit: integer("daily_limit").notNull(),
  monthlyLimit: integer("monthly_limit").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Optional per-user override, bounded by env hard caps and auditable. */
export const cvUserOverrides = pgTable("cv_user_overrides", {
  userId: bigint("user_id", { mode: "number" })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  dailyLimit: integer("daily_limit"),
  monthlyLimit: integer("monthly_limit"),
  reason: text("reason").notNull().default(""),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdByUserId: bigint("created_by_user_id", { mode: "number" }).references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
