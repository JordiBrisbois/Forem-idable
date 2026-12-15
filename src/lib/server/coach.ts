import { getCurrentUser } from "@/lib/server/auth";
import { db, ensureDatabase } from "@/lib/server/db";
import { NotFoundError, ValidationError } from "@/lib/server/errors";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { markCoachAction, type CoachCapableUser } from "@/lib/server/coachGroups";
import { logServerEvent } from "@/lib/server/observability";
import { toNumericId } from "@/lib/server/common";
import { buildCoachApplicationSummary } from "@/features/coach/applicationSummary";
import { CoachGroupMember } from "@/types/coach";
import { AuthUser, UserRole } from "@/types/auth";
import { JobApplication } from "@/types/application";
import { canCoach, isAdmin } from "@/lib/authz";
import { CoachDashboardData, CoachGroupSummary, CoachUserSummary } from "@/types/coach";
import { listCoachDashboardApplications } from "@/lib/server/coachApplications";
import {
  notifyAdminsDashboardChanged,
  notifySessionChanged,
} from "@/lib/server/realtimePublishers";
interface CoachDashboardFilters {
  userId?: number | null;
  groupId?: number | null;
  role?: UserRole | null;
  search?: string | null;
  limit?: number | null;
  offset?: number | null;
}

const MAX_USERS_PAGE_SIZE = 500;

interface ScopedUserRow {
  id: number | string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  ai_plan: string;
  search_goal: string;
  beneficiary_stage: string;
  last_seen_at: string | null;
  last_coach_action_at: string | null;
  group_ids: Array<number | string> | null;
  group_names: string[] | null;
  total_count?: number | string | null;
}

export interface ScopedUsersResult {
  rows: ScopedUserRow[];
  total: number;
}

function toCoachUserSummary(row: ScopedUserRow, applications: JobApplication[]): CoachUserSummary {
  const userId = toNumericId(row.id);
  if (userId === null) {
    throw new Error("Invalid user id in coach dashboard");
  }

  return {
    id: userId,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    aiPlan: row.ai_plan,
    searchGoal: row.search_goal as CoachUserSummary["searchGoal"],
    beneficiaryStage: row.beneficiary_stage as CoachUserSummary["beneficiaryStage"],
    groupIds: normalizeGroupIds(row.group_ids),
    groupNames: row.group_names ?? [],
    ...buildCoachApplicationSummary(applications),
    lastSeenAt: row.last_seen_at,
    lastCoachActionAt: row.last_coach_action_at,
    applications,
  };
}

/**
 * Loads the scoped user summaries for one dashboard or export, without the
 * surrounding groups. Used by the export path so a cohort export queries only
 * the users in that cohort (`WHERE group_id = $1`) rather than rebuilding the
 * whole dashboard.
 */
export async function loadScopedUserSummaries(
  viewer: CoachCapableUser,
  filters: CoachDashboardFilters = {},
): Promise<{ users: CoachUserSummary[]; total: number }> {
  await ensureDatabase();
  const scopedUsers = await loadScopedUsers(viewer, filters);
  const scopedUserIds = scopedUsers.rows
    .map((row) => toNumericId(row.id))
    .filter((userId): userId is number => userId !== null);
  const applicationsByUser = await listCoachDashboardApplications(scopedUserIds);

  return {
    users: scopedUsers.rows.map((row) =>
      toCoachUserSummary(row, applicationsByUser.get(toNumericId(row.id) ?? 0) ?? []),
    ),
    total: scopedUsers.total,
  };
}

/**
 * Loads one group's id and name if the viewer may see it. A targeted `WHERE
 * id = $1` lookup for the export path, so it does not rebuild the dashboard
 * just to resolve a cohort name.
 */
export async function loadVisibleGroup(
  viewer: CoachCapableUser,
  groupId: number,
): Promise<{ id: number; name: string } | null> {
  await ensureDatabase();
  const result = await db.query<{ id: number | string; name: string }>(
    `SELECT id, name
     FROM coach_groups
     WHERE id = $1
       AND (
         $2
         OR id IN (
           SELECT group_id
           FROM coach_group_coaches
           WHERE user_id = $3
         )
       )
     LIMIT 1`,
    [groupId, isAdmin(viewer.role), viewer.id],
  );

  const row = result.rows[0];
  const id = toNumericId(row?.id ?? null);
  if (!row || id === null) return null;

  return { id, name: row.name };
}

function normalizeGroupIds(value: Array<number | string> | null | undefined): number[] {
  return (value ?? [])
    .map((entry) => toNumericId(entry))
    .filter((entry): entry is number => entry !== null);
}

function normalizePageSize(value: number | null | undefined): number | null {
  if (!value || !Number.isFinite(value)) return null;
  return Math.max(1, Math.min(MAX_USERS_PAGE_SIZE, Math.floor(value)));
}

function normalizePageOffset(value: number | null | undefined): number {
  if (!value || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

interface ScopedUsersQueryParts {
  cteSql: string;
  whereSql: string;
  values: unknown[];
}

/**
 * Shared CTE + predicate for the scoped user list.
 *
 * The visibility rules live entirely in SQL: `visible_groups` resolves to every
 * group for an admin, or to the groups the coach manages, and `memberships`
 * aggregates a user's groups restricted to those. Nothing is filtered in JS
 * afterwards, so the database never streams rows the caller may not see.
 */
function buildScopedUsersQueryParts(
  viewer: CoachCapableUser,
  filters: CoachDashboardFilters,
): ScopedUsersQueryParts {
  const values: unknown[] = [];
  const push = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };

  const adminParam = push(isAdmin(viewer.role));
  const viewerParam = push(viewer.id);

  const cteSql = `
    WITH visible_groups AS (
      SELECT id
      FROM coach_groups
      WHERE ${adminParam}
         OR id IN (
           SELECT group_id
           FROM coach_group_coaches
           WHERE user_id = ${viewerParam}
         )
    ),
    memberships AS (
      SELECT coach_group_members.user_id,
             array_agg(coach_group_members.group_id ORDER BY coach_groups.name ASC) AS group_ids,
             array_agg(coach_groups.name ORDER BY coach_groups.name ASC) AS group_names
      FROM coach_group_members
      INNER JOIN coach_groups ON coach_groups.id = coach_group_members.group_id
      WHERE coach_group_members.group_id IN (SELECT id FROM visible_groups)
      GROUP BY coach_group_members.user_id
    )`;

  const conditions = [`(${adminParam} OR memberships.user_id IS NOT NULL)`];

  if (filters.userId) {
    const param = push(filters.userId);
    conditions.push(`users.id = ${param}`);
  }
  if (filters.groupId) {
    const param = push(filters.groupId);
    conditions.push(`${param} = ANY(memberships.group_ids)`);
  }
  if (filters.role) {
    const param = push(filters.role);
    conditions.push(`users.role = ${param}`);
  }

  const search = filters.search?.trim();
  if (search) {
    // Escape LIKE wildcards so a literal "%" in a name is not a match-all.
    const pattern = `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    const param = push(pattern);
    conditions.push(`(
      users.first_name ILIKE ${param}
      OR users.last_name ILIKE ${param}
      OR users.email ILIKE ${param}
      OR (users.first_name || ' ' || users.last_name) ILIKE ${param}
      OR EXISTS (
        SELECT 1
        FROM unnest(memberships.group_names) AS group_name
        WHERE group_name ILIKE ${param}
      )
    )`);
  }

  return { cteSql, whereSql: conditions.join(" AND "), values };
}

export function buildScopedUsersQuery(
  viewer: CoachCapableUser,
  filters: CoachDashboardFilters = {},
) {
  const { cteSql, whereSql, values } = buildScopedUsersQueryParts(viewer, filters);
  const push = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };

  const limit = normalizePageSize(filters.limit);
  const offset = normalizePageOffset(filters.offset);
  const pagination = limit ? `LIMIT ${push(limit)} OFFSET ${push(offset)}` : "";

  const text = `${cteSql}
    SELECT users.id,
           users.email,
           users.first_name,
           users.last_name,
           users.role,
           users.ai_plan,
           users.search_goal,
           users.beneficiary_stage,
           users.last_seen_at,
           users.last_coach_action_at,
           COALESCE(memberships.group_ids, '{}') AS group_ids,
           COALESCE(memberships.group_names, '{}') AS group_names,
           COUNT(*) OVER() AS total_count
    FROM users
    LEFT JOIN memberships ON memberships.user_id = users.id
    WHERE ${whereSql}
    ORDER BY users.last_name ASC, users.first_name ASC, users.email ASC
    ${pagination}`;

  return { text, values };
}

export function buildScopedUsersCountQuery(
  viewer: CoachCapableUser,
  filters: CoachDashboardFilters = {},
) {
  const { cteSql, whereSql, values } = buildScopedUsersQueryParts(viewer, filters);
  const text = `${cteSql}
    SELECT COUNT(*)::text AS count
    FROM users
    LEFT JOIN memberships ON memberships.user_id = users.id
    WHERE ${whereSql}`;

  return { text, values };
}

/**
 * Loads the users visible to `viewer`, scoped and paginated in SQL.
 *
 * `total` is carried by a window count so the caller gets pagination metadata
 * without a second query; the count query only runs when an out-of-range offset
 * returns no rows.
 */
export async function loadScopedUsers(
  viewer: CoachCapableUser,
  filters: CoachDashboardFilters = {},
): Promise<ScopedUsersResult> {
  const { text, values } = buildScopedUsersQuery(viewer, filters);
  const result = await db.query<ScopedUserRow>(text, values);
  const rows = result.rows;
  let total = rows.length > 0 ? Number(rows[0]?.total_count ?? rows.length) : 0;

  if (rows.length === 0 && normalizePageOffset(filters.offset) > 0) {
    const count = buildScopedUsersCountQuery(viewer, filters);
    const countResult = await db.query<{ count: string }>(count.text, count.values);
    total = Number(countResult.rows[0]?.count ?? "0");
  }

  return { rows, total };
}

function toGroupParticipant(input: {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  last_seen_at?: string | null;
}) {
  return {
    id: input.id,
    email: input.email,
    firstName: input.first_name,
    lastName: input.last_name,
    role: input.role,
    lastSeenAt: input.last_seen_at ?? null,
  };
}

export async function requireCoachAccess(): Promise<CoachCapableUser | null> {
  const user = await getCurrentUser();
  if (!user || !canCoach(user.role)) {
    return null;
  }

  return user as CoachCapableUser;
}

export async function requireAdminAccess(): Promise<(AuthUser & { role: "admin" }) | null> {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user.role)) {
    return null;
  }

  return user as AuthUser & { role: "admin" };
}

export async function getCoachDashboard(
  viewer: CoachCapableUser,
  filters: CoachDashboardFilters = {},
): Promise<CoachDashboardData> {
  await ensureDatabase();
  const admin = isAdmin(viewer.role);

  // Groups and their members/coaches are scoped in SQL. Only the groups the
  // viewer may see are ever loaded, so a coach no longer pulls the whole
  // membership table and filters it in memory.
  const [scopedUsers, groupsResult, membersResult, coachesResult, availableCoachesResult] =
    await Promise.all([
      loadScopedUsers(viewer, filters),
      db.query<{
        id: number;
        name: string;
        created_at: string;
        archived_at: string | null;
        created_by: number;
        created_by_email: string;
        created_by_first_name: string;
        created_by_last_name: string;
        manager_coach_user_id: number | null;
        program_id: number | null;
        program_name: string | null;
      }>(
        `SELECT coach_groups.id,
                coach_groups.name,
                coach_groups.created_at,
                coach_groups.archived_at,
                coach_groups.created_by,
                coach_groups.manager_coach_user_id,
                coach_groups.program_id,
                programs.name AS program_name,
                users.email AS created_by_email,
                users.first_name AS created_by_first_name,
                users.last_name AS created_by_last_name
         FROM coach_groups
         INNER JOIN users ON users.id = coach_groups.created_by
         LEFT JOIN programs ON programs.id = coach_groups.program_id
         WHERE $1
            OR coach_groups.id IN (
              SELECT group_id
              FROM coach_group_coaches
              WHERE user_id = $2
            )
         ORDER BY coach_groups.name ASC, coach_groups.created_at DESC`,
        [admin, viewer.id],
      ),
      db.query<{
        group_id: number;
        user_id: number;
        email: string;
        first_name: string;
        last_name: string;
        role: UserRole;
      }>(
        `SELECT coach_group_members.group_id,
                users.id AS user_id,
                users.email,
                users.first_name,
                users.last_name,
                users.role
         FROM coach_group_members
         INNER JOIN users ON users.id = coach_group_members.user_id
         WHERE $1
            OR coach_group_members.group_id IN (
              SELECT group_id
              FROM coach_group_coaches
              WHERE user_id = $2
            )
         ORDER BY users.last_name ASC, users.first_name ASC, users.email ASC`,
        [admin, viewer.id],
      ),
      db.query<{
        group_id: number;
        user_id: number;
        email: string;
        first_name: string;
        last_name: string;
        role: UserRole;
        last_seen_at: string | null;
      }>(
        `SELECT coach_group_coaches.group_id,
                users.id AS user_id,
                users.email,
                users.first_name,
                users.last_name,
                users.role,
                users.last_seen_at
         FROM coach_group_coaches
         INNER JOIN users ON users.id = coach_group_coaches.user_id
         WHERE $1
            OR coach_group_coaches.group_id IN (
              SELECT group_id
              FROM coach_group_coaches
              WHERE user_id = $2
            )
         ORDER BY users.last_name ASC, users.first_name ASC, users.email ASC`,
        [admin, viewer.id],
      ),
      db.query<{
        id: number;
        email: string;
        first_name: string;
        last_name: string;
        role: UserRole;
      }>(
        `SELECT id, email, first_name, last_name, role
         FROM users
         WHERE role IN ('coach', 'admin')
         ORDER BY last_name ASC, first_name ASC, email ASC`,
      ),
    ]);

  const groupsById = new Map<number, CoachGroupSummary>();
  for (const row of groupsResult.rows) {
    const groupId = toNumericId(row.id);
    const createdById = toNumericId(row.created_by);
    const managerCoachId = toNumericId(row.manager_coach_user_id);
    if (groupId === null || createdById === null) {
      continue;
    }

    groupsById.set(groupId, {
      id: groupId,
      name: row.name,
      createdAt: row.created_at,
      archivedAt: row.archived_at,
      createdBy: {
        id: createdById,
        email: row.created_by_email,
        firstName: row.created_by_first_name,
        lastName: row.created_by_last_name,
      },
      managerCoachId,
      programId: toNumericId(row.program_id),
      programName: row.program_name,
      members: [],
      coaches: [],
    });
  }

  for (const row of coachesResult.rows) {
    const groupId = toNumericId(row.group_id);
    const userId = toNumericId(row.user_id);
    if (groupId === null || userId === null) continue;

    const group = groupsById.get(groupId);
    if (!group) continue;

    group.coaches.push(
      toGroupParticipant({
        id: userId,
        email: row.email,
        first_name: row.first_name,
        last_name: row.last_name,
        role: row.role,
        last_seen_at: row.last_seen_at,
      }),
    );
  }

  for (const row of membersResult.rows) {
    const groupId = toNumericId(row.group_id);
    const userId = toNumericId(row.user_id);
    if (groupId === null || userId === null) continue;

    const group = groupsById.get(groupId);
    if (!group) continue;

    group.members.push(
      toGroupParticipant({
        id: userId,
        email: row.email,
        first_name: row.first_name,
        last_name: row.last_name,
        role: row.role,
      }),
    );
  }

  const scopedUserIds = scopedUsers.rows
    .map((row) => toNumericId(row.id))
    .filter((userId): userId is number => userId !== null);
  const applicationsByUser = await listCoachDashboardApplications(scopedUserIds);

  const users: CoachUserSummary[] = scopedUsers.rows.map((row) =>
    toCoachUserSummary(row, applicationsByUser.get(toNumericId(row.id) ?? 0) ?? []),
  );

  return {
    viewer,
    users,
    totalUsers: scopedUsers.total,
    groups: Array.from(groupsById.values()),
    availableCoaches: availableCoachesResult.rows
      .filter((row) => canCoach(row.role))
      .map((row) => {
        const coachId = toNumericId(row.id);
        if (coachId === null) return null;
        return toGroupParticipant({
          id: coachId,
          email: row.email,
          first_name: row.first_name,
          last_name: row.last_name,
          role: row.role,
        });
      })
      .filter((row): row is CoachGroupMember => Boolean(row)),
  };
}

export async function setUserRole(userId: number, role: UserRole, actorId?: number) {
  await ensureDatabase();
  const previousResult = await db.query<{ role: UserRole }>(
    `SELECT role
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId],
  );
  const previousRole = previousResult.rows[0]?.role ?? null;
  if (!previousRole) {
    throw new NotFoundError("Utilisateur introuvable.");
  }

  // Never allow removing the last administrator, nor self-demotion.
  if (isAdmin(previousRole) && !isAdmin(role)) {
    if (actorId !== undefined && actorId === userId) {
      throw new ValidationError("Vous ne pouvez pas retirer votre propre rôle administrateur.");
    }
    const adminCountResult = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users WHERE role = 'admin'`,
    );
    if (Number(adminCountResult.rows[0]?.count ?? "0") <= 1) {
      throw new ValidationError("Impossible : il doit rester au moins un administrateur.");
    }
  }

  await db.query(
    `UPDATE users
     SET role = $2
     WHERE id = $1`,
    [userId, role],
  );

  if (!canCoach(role)) {
    await db.query(
      `DELETE FROM coach_group_coaches
       WHERE user_id = $1`,
      [userId],
    );
    await db.query(
      `UPDATE coach_groups
       SET manager_coach_user_id = NULL
       WHERE manager_coach_user_id = $1`,
      [userId],
    );
    // Invalidate calendar feeds this user created (they no longer have access).
    await db.query(
      `UPDATE calendar_subscriptions
       SET revoked_at = NOW()
       WHERE created_by = $1 AND revoked_at IS NULL`,
      [userId],
    );
  }

  if (actorId) {
    await markCoachAction(actorId);
    await recordAuditEvent({
      actorUserId: actorId,
      action: "admin_role_changed",
      targetUserId: userId,
      payload: { fromRole: previousRole, toRole: role },
    });
    logServerEvent({
      category: "admin",
      action: "role_changed",
      meta: { actorUserId: actorId, targetUserId: userId, fromRole: previousRole, toRole: role },
    });
  }

  if (previousRole !== role) {
    void notifyAdminsDashboardChanged("role");
    void notifySessionChanged(userId);
  }
}

export {
  addCoachToGroup,
  assertCanAccessCoachUser,
  addUserToCoachGroup,
  canAccessCoachUser,
  canManageCoachAssignments,
  canManageCoachGroup,
  createCoachGroup,
  deleteCoachGroup,
  markCoachAction,
  removeCoachFromGroup,
  removeUserFromCoachGroup,
  setCoachGroupManager,
  updateCoachGroup,
} from "@/lib/server/coachGroups";

export {
  type CoachImportDateFormat,
  type CoachImportedApplicationInput,
  deleteCoachManagedApplication,
  importCoachApplicationsForUser,
  updateCoachApplicationNotes,
  updateCoachManagedApplication,
} from "@/lib/server/coachApplications";
