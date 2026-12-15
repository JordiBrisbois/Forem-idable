import { sql } from "drizzle-orm";
import {
  boolean,
  bigint,
  bigserial,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import { coachGroups } from "./coaching";

export const featuredSearches = pgTable(
  "featured_searches",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    ctaLabel: text("cta_label").notNull(),
    query: jsonb("query")
      .notNull()
      .default(sql`'{}'::jsonb`),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    activeSortIdx: index("featured_searches_active_sort_idx").on(table.isActive, table.sortOrder),
    updatedAtIdx: index("featured_searches_updated_at_idx").on(table.updatedAt),
  }),
);

/** Coach-managed beneficiary groups with optional archiving and manager assignment. */

export const apiKeys = pgTable(
  "api_keys",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    keyPrefix: text("key_prefix").notNull(),
    lastFour: text("last_four").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => ({
    userIdIdx: index("api_keys_user_id_idx").on(table.userId),
    activeIdx: index("api_keys_active_idx").on(table.userId, table.revokedAt),
  }),
);

/** Time-limited password reset tokens with expiry. */

export const calendarSubscriptions = pgTable(
  "calendar_subscriptions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    scope: text("scope").notNull().default("group"),
    groupId: bigint("group_id", { mode: "number" }).references(() => coachGroups.id, {
      onDelete: "cascade",
    }),
    tokenHash: text("token_hash").notNull().unique(),
    keyPrefix: text("key_prefix").notNull().default(""),
    lastFour: text("last_four").notNull().default(""),
    createdBy: bigint("created_by", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => ({
    scopeGroupIdx: index("calendar_subscriptions_scope_group_idx").on(
      table.scope,
      table.groupId,
      table.revokedAt,
    ),
    createdByIdx: index("calendar_subscriptions_created_by_idx").on(table.createdBy),
  }),
);

/** Audit trail for admin/coach actions, GDPR exports, and security events. */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorUserId: bigint("actor_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    targetUserId: bigint("target_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    groupId: bigint("group_id", { mode: "number" }).references(() => coachGroups.id, {
      onDelete: "set null",
    }),
    payload: jsonb("payload")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    actorUserIdIdx: index("audit_logs_actor_user_id_idx").on(table.actorUserId),
    targetUserIdIdx: index("audit_logs_target_user_id_idx").on(table.targetUserId),
    groupIdIdx: index("audit_logs_group_id_idx").on(table.groupId),
    actionIdx: index("audit_logs_action_idx").on(table.action, table.createdAt),
  }),
);

/** GDPR data export requests with status tracking and expiry. */
export const dataExportRequests = pgTable(
  "data_export_requests",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    format: text("format").notNull().default("json"),
    payload: jsonb("payload"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (table) => ({
    userCreatedIdx: index("data_export_requests_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    userStatusIdx: index("data_export_requests_user_status_idx").on(table.userId, table.status),
    expiresAtIdx: index("data_export_requests_expires_at_idx").on(table.expiresAt),
  }),
);

/** GDPR account deletion requests with admin review workflow. */
export const accountDeletionRequests = pgTable(
  "account_deletion_requests",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    reason: text("reason"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedByUserId: bigint("reviewed_by_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    reviewNote: text("review_note"),
  },
  (table) => ({
    userRequestedIdx: index("account_deletion_requests_user_requested_idx").on(
      table.userId,
      table.requestedAt,
    ),
    userStatusIdx: index("account_deletion_requests_user_status_idx").on(
      table.userId,
      table.status,
    ),
  }),
);

/** Legal holds blocking deletion/purge for users, conversations, or applications. */
export const legalHolds = pgTable(
  "legal_holds",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    targetType: text("target_type").notNull(),
    targetId: bigint("target_id", { mode: "number" }).notNull(),
    reason: text("reason").notNull(),
    createdByUserId: bigint("created_by_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    releasedAt: timestamp("released_at", { withTimezone: true }),
  },
  (table) => ({
    targetIdx: index("legal_holds_target_idx").on(
      table.targetType,
      table.targetId,
      table.releasedAt,
    ),
    createdByIdx: index("legal_holds_created_by_idx").on(table.createdByUserId),
  }),
);

/** Log of authorized data disclosures to authorities (GDPR compliance). */
export const disclosureLogs = pgTable(
  "disclosure_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    requestType: text("request_type").notNull().default("authority_request"),
    authorityName: text("authority_name").notNull(),
    legalBasis: text("legal_basis"),
    targetType: text("target_type").notNull(),
    targetId: bigint("target_id", { mode: "number" }),
    scopeSummary: text("scope_summary").notNull(),
    exportReference: text("export_reference"),
    payload: jsonb("payload")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdByUserId: bigint("created_by_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    requestTypeCreatedIdx: index("disclosure_logs_request_type_created_idx").on(
      table.requestType,
      table.createdAt,
    ),
    targetIdx: index("disclosure_logs_target_idx").on(table.targetType, table.targetId),
    createdByIdx: index("disclosure_logs_created_by_idx").on(table.createdByUserId),
  }),
);

/**
 * Local mirror of the ODWB "offres-d-emploi-forem" dataset.
 *
 * Search reads from here instead of calling ODWB per query: the dataset has a
 * shared 10 000 calls/day cap that any consumer can exhaust, and a valid API key
 * does not lift it. One scheduled sync (~250 calls) replaces every search call.
 *
 * `localities` and `postalCodes` are stored lower-cased: they are search keys,
 * not display values (the raw record is kept in `payload` for rendering).
 */
