import { bigint, bigserial, index, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { BeneficiaryStage } from "@/types/beneficiaryStage";
import { users } from "./identity";

export const coachGroups = pgTable(
  "coach_groups",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    name: text("name").notNull(),
    createdBy: bigint("created_by", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    managerCoachUserId: bigint("manager_coach_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    createdByIdx: index("coach_groups_created_by_idx").on(table.createdBy),
    managerCoachUserIdIdx: index("coach_groups_manager_coach_user_id_idx").on(table.managerCoachUserId),
    archivedAtIdx: index("coach_groups_archived_at_idx").on(table.archivedAt),
  })
);

/** Many-to-many link between coach groups and their beneficiary members. */
export const coachGroupMembers = pgTable(
  "coach_group_members",
  {
    groupId: bigint("group_id", { mode: "number" })
      .notNull()
      .references(() => coachGroups.id, { onDelete: "cascade" }),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.groupId, table.userId] }),
    userIdIdx: index("coach_group_members_user_id_idx").on(table.userId),
  })
);

/** Many-to-many link between coach groups and assigned coaches. */
export const coachGroupCoaches = pgTable(
  "coach_group_coaches",
  {
    groupId: bigint("group_id", { mode: "number" })
      .notNull()
      .references(() => coachGroups.id, { onDelete: "cascade" }),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.groupId, table.userId] }),
    userIdIdx: index("coach_group_coaches_user_id_idx").on(table.userId),
  })
);

/** Historical parcours stage transitions for a beneficiary. */
export const userStageHistory = pgTable(
  "user_stage_history",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: bigint("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    stage: text("stage").$type<BeneficiaryStage>().notNull(),
    reason: text("reason"),
    createdByUserId: bigint("created_by_user_id", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("user_stage_history_user_id_idx").on(table.userId, table.createdAt),
  })
);

/** Messaging conversations (group-chat via coachGroupId or 1:1 via direct). */
