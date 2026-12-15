import {
  boolean,
  bigint,
  bigserial,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./identity";

export const applications = pgTable(
  "applications",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobId: text("job_id").notNull(),
    position: integer("position").notNull().default(0),
    status: text("status").notNull(),
    appliedAt: timestamp("applied_at", { withTimezone: true }).notNull(),
    followUpDueAt: timestamp("follow_up_due_at", { withTimezone: true }),
    followUpEnabled: boolean("follow_up_enabled").notNull().default(true),
    lastFollowUpAt: timestamp("last_follow_up_at", { withTimezone: true }),
    interviewAt: timestamp("interview_at", { withTimezone: true }),
    interviewDetails: text("interview_details"),
    beneficiaryNotes: text("beneficiary_notes"),
    proofs: text("proofs"),
    sourceType: text("source_type").notNull().default("tracked"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => ({
    userJobIdx: index("applications_user_job_idx").on(table.userId, table.jobId),
    userStatusIdx: index("applications_user_status_idx").on(table.userId, table.status),
    userPositionIdx: index("applications_user_position_idx").on(table.userId, table.position),
    followUpDueIdx: index("applications_follow_up_due_idx").on(table.followUpDueAt),
    updatedAtIdx: index("applications_updated_at_idx").on(table.updatedAt),
    userJobUnique: uniqueIndex("applications_user_job_unique").on(table.userId, table.jobId),
  }),
);

/** Job metadata (title, company, URL, etc.) for each application. One-to-one with applications. */
export const applicationJobs = pgTable(
  "application_jobs",
  {
    applicationId: bigint("application_id", { mode: "number" })
      .primaryKey()
      .references(() => applications.id, { onDelete: "cascade" }),
    provider: text("provider"),
    externalJobId: text("external_job_id"),
    title: text("title").notNull(),
    company: text("company"),
    location: text("location"),
    contractType: text("contract_type"),
    url: text("url"),
    publicationDate: timestamp("publication_date", { withTimezone: true }),
    pdfUrl: text("pdf_url"),
    description: text("description"),
    rawPayload: jsonb("raw_payload"),
  },
  (table) => ({
    providerExternalJobIdx: index("application_jobs_provider_external_job_idx").on(
      table.provider,
      table.externalJobId,
    ),
    companyIdx: index("application_jobs_company_idx").on(table.company),
    titleIdx: index("application_jobs_title_idx").on(table.title),
  }),
);

/** Coach-only private notes (one per application) with contributor tracking. */
export const applicationPrivateNotes = pgTable(
  "application_private_notes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    applicationId: bigint("application_id", { mode: "number" })
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdByUserId: bigint("created_by_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    createdByFirstName: text("created_by_first_name").notNull().default(""),
    createdByLastName: text("created_by_last_name").notNull().default(""),
    createdByEmail: text("created_by_email").notNull().default(""),
    createdByRole: text("created_by_role").notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    isLegacy: boolean("is_legacy").notNull().default(false),
  },
  (table) => ({
    applicationIdx: index("application_private_notes_application_idx").on(table.applicationId),
    applicationUnique: uniqueIndex("application_private_notes_application_unique").on(
      table.applicationId,
    ),
  }),
);

export const applicationPrivateNoteContributors = pgTable(
  "application_private_note_contributors",
  {
    privateNoteId: bigint("private_note_id", { mode: "number" })
      .notNull()
      .references(() => applicationPrivateNotes.id, { onDelete: "cascade" }),
    userId: bigint("user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    firstName: text("first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    displayName: text("display_name").notNull(),
    email: text("email"),
    role: text("role").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.privateNoteId, table.displayName, table.role] }),
    userIdIdx: index("application_private_note_contributors_user_id_idx").on(table.userId),
  }),
);

/** Shared notes visible to multiple coaches on an application. */
export const applicationSharedNotes = pgTable(
  "application_shared_notes",
  {
    id: text("id").primaryKey(),
    applicationId: bigint("application_id", { mode: "number" })
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdByUserId: bigint("created_by_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    createdByFirstName: text("created_by_first_name").notNull().default(""),
    createdByLastName: text("created_by_last_name").notNull().default(""),
    createdByEmail: text("created_by_email").notNull().default(""),
    createdByRole: text("created_by_role").notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    isLegacy: boolean("is_legacy").notNull().default(false),
    visibility: text("visibility").notNull().default("coach_shared"),
  },
  (table) => ({
    applicationUpdatedIdx: index("application_shared_notes_application_updated_idx").on(
      table.applicationId,
      table.updatedAt,
    ),
  }),
);

export const applicationSharedNoteContributors = pgTable(
  "application_shared_note_contributors",
  {
    sharedNoteId: text("shared_note_id")
      .notNull()
      .references(() => applicationSharedNotes.id, { onDelete: "cascade" }),
    userId: bigint("user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    firstName: text("first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    displayName: text("display_name").notNull(),
    email: text("email"),
    role: text("role").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.sharedNoteId, table.displayName, table.role] }),
    userIdIdx: index("application_shared_note_contributors_user_id_idx").on(table.userId),
  }),
);

/** Job search session history for autocomplete and recent searches. */
