import { toNumericId } from "@/lib/server/common";
import { db, ensureDatabase } from "@/lib/server/db";

function toIdList(rows: Array<{ user_id: number | string | null }>): number[] {
  const ids = new Set<number>();

  for (const row of rows) {
    const id = toNumericId(row.user_id);
    if (id !== null) {
      ids.add(id);
    }
  }

  return [...ids];
}

export async function resolveAdminIds(): Promise<number[]> {
  await ensureDatabase();
  const result = await db.query<{ user_id: number | string | null }>(
    `SELECT id AS user_id FROM users WHERE role = 'admin'`,
  );
  return toIdList(result.rows);
}

export async function resolveStaffIds(): Promise<number[]> {
  await ensureDatabase();
  const result = await db.query<{ user_id: number | string | null }>(
    `SELECT id AS user_id FROM users WHERE role IN ('coach', 'admin')`,
  );
  return toIdList(result.rows);
}

export async function resolveAllUserIds(): Promise<number[]> {
  await ensureDatabase();
  const result = await db.query<{ user_id: number | string | null }>(
    `SELECT id AS user_id FROM users`,
  );
  return toIdList(result.rows);
}

/**
 * Everyone who should see a change to a cohort: assigned coaches, its manager
 * and every admin (admins supervise all cohorts). Reading the admins here keeps
 * call sites from having to remember them.
 */
export async function resolveGroupStaffIds(groupId: number): Promise<number[]> {
  await ensureDatabase();
  const result = await db.query<{ user_id: number | string | null }>(
    `SELECT DISTINCT staff.user_id
     FROM (
       SELECT coach_group_coaches.user_id
       FROM coach_group_coaches
       WHERE coach_group_coaches.group_id = $1
       UNION
       SELECT coach_groups.manager_coach_user_id
       FROM coach_groups
       WHERE coach_groups.id = $1
         AND coach_groups.manager_coach_user_id IS NOT NULL
       UNION
       SELECT users.id
       FROM users
       WHERE users.role = 'admin'
     ) AS staff(user_id)`,
    [groupId],
  );
  return toIdList(result.rows);
}

/**
 * Staff who follow a beneficiary through at least one shared cohort, plus every
 * admin. Used when the beneficiary's own data changes (application, interview,
 * stage, goal) and every relevant dashboard must refresh.
 */
export async function resolveBeneficiaryStaffIds(userId: number): Promise<number[]> {
  await ensureDatabase();
  const result = await db.query<{ user_id: number | string | null }>(
    `SELECT DISTINCT staff.user_id
     FROM (
       SELECT coach_group_coaches.user_id
       FROM coach_group_members
       INNER JOIN coach_group_coaches
         ON coach_group_coaches.group_id = coach_group_members.group_id
       WHERE coach_group_members.user_id = $1
       UNION
       SELECT coach_groups.manager_coach_user_id
       FROM coach_group_members
       INNER JOIN coach_groups
         ON coach_groups.id = coach_group_members.group_id
       WHERE coach_group_members.user_id = $1
         AND coach_groups.manager_coach_user_id IS NOT NULL
       UNION
       SELECT users.id
       FROM users
       WHERE users.role = 'admin'
     ) AS staff(user_id)`,
    [userId],
  );
  return toIdList(result.rows);
}

/** Active participants of a cohort conversation: members, coaches and manager. */
export async function resolveGroupParticipantIds(groupId: number): Promise<number[]> {
  await ensureDatabase();
  const result = await db.query<{ user_id: number | string | null }>(
    `SELECT DISTINCT participants.user_id
     FROM (
       SELECT coach_group_members.user_id
       FROM coach_group_members
       WHERE coach_group_members.group_id = $1
       UNION
       SELECT coach_group_coaches.user_id
       FROM coach_group_coaches
       WHERE coach_group_coaches.group_id = $1
       UNION
       SELECT coach_groups.manager_coach_user_id
       FROM coach_groups
       WHERE coach_groups.id = $1
         AND coach_groups.manager_coach_user_id IS NOT NULL
     ) AS participants(user_id)`,
    [groupId],
  );
  return toIdList(result.rows);
}
