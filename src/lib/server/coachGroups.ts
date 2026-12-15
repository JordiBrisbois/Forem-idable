import { recordAuditEvent } from "@/lib/server/auditLog";
import { db, ensureDatabase } from "@/lib/server/db";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/server/errors";
import { logServerEvent } from "@/lib/server/observability";
import { toNumericId } from "@/lib/server/common";
import { AuthUser, UserRole } from "@/types/auth";
import { canCoach, isAdmin, isBeneficiary, isCoach } from "@/lib/authz";
import { SearchGoal } from "@/types/preferences";
import { BeneficiaryStage, stageToSearchGoal } from "@/types/beneficiaryStage";
import {
  notifyBeneficiaryChanged,
  notifyDashboardChanged,
  notifyGroupChanged,
} from "@/lib/server/realtimePublishers";
import { resolveGroupStaffIds } from "@/lib/server/realtimeRecipients";
import { notifyGroupConversationChanged } from "@/lib/server/messagingNotifications";

export type CoachCapableUser = AuthUser & { role: "coach" | "admin" };

export async function getManagedGroupIdsForCoach(userId: number) {
  await ensureDatabase();
  const result = await db.query<{ group_id: number }>(
    `SELECT group_id
     FROM coach_group_coaches
     WHERE user_id = $1`,
    [userId],
  );

  return result.rows
    .map((row) => toNumericId(row.group_id))
    .filter((groupId): groupId is number => groupId !== null);
}

export async function canManageCoachGroup(actor: CoachCapableUser, groupId: number) {
  if (isAdmin(actor.role)) {
    return true;
  }

  await ensureDatabase();
  const result = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM coach_group_coaches
       WHERE group_id = $1
         AND user_id = $2
     ) AS exists`,
    [groupId, actor.id],
  );

  return Boolean(result.rows[0]?.exists);
}

/**
 * Whether the actor may change who coaches a group, archive it or delete it.
 *
 * A cohort has one optional "responsable" (`manager_coach_user_id`) but it is a
 * label only: any coach assigned to the cohort manages it, the same way any
 * assigned coach can add members. Keeping a manager-only right blocked a team of
 * coaches behind a role that nothing in the UI explained (ADR-0015).
 */
export async function canManageCoachAssignments(actor: CoachCapableUser, groupId: number) {
  return canManageCoachGroup(actor, groupId);
}

export async function canRemoveCoachAssignmentFromGroup(actor: CoachCapableUser, groupId: number) {
  return canManageCoachAssignments(actor, groupId);
}

export async function assertCanManageCoachGroup(actor: CoachCapableUser, groupId: number) {
  const allowed = await canManageCoachGroup(actor, groupId);
  if (!allowed) {
    throw new ForbiddenError();
  }
}

export async function canAccessCoachUser(actor: CoachCapableUser, userId: number) {
  if (isAdmin(actor.role)) {
    return true;
  }

  await ensureDatabase();
  const result = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM coach_group_members
       INNER JOIN coach_group_coaches
         ON coach_group_coaches.group_id = coach_group_members.group_id
       WHERE coach_group_members.user_id = $1
         AND coach_group_coaches.user_id = $2
     ) AS exists`,
    [userId, actor.id],
  );

  return Boolean(result.rows[0]?.exists);
}

export async function assertCanAccessCoachUser(actor: CoachCapableUser, userId: number) {
  const allowed = await canAccessCoachUser(actor, userId);
  if (!allowed) {
    throw new ForbiddenError();
  }
}

export async function markCoachAction(userId: number) {
  await ensureDatabase();
  await db.query(
    `UPDATE users
     SET last_coach_action_at = NOW()
     WHERE id = $1
       AND role IN ('coach', 'admin')`,
    [userId],
  );
}

export async function createCoachGroup(
  name: string,
  actor: CoachCapableUser,
  programId?: number | null,
) {
  await ensureDatabase();
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Group name required");
  }

  const result = await db.query<{ id: number }>(
    `INSERT INTO coach_groups (name, created_by, manager_coach_user_id, program_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [trimmed, actor.id, canCoach(actor.role) ? actor.id : null, programId ?? null],
  );

  if (canCoach(actor.role)) {
    await db.query(
      `INSERT INTO coach_group_coaches (group_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (group_id, user_id) DO NOTHING`,
      [result.rows[0].id, actor.id],
    );
  }

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "group_created",
    groupId: result.rows[0].id,
    payload: { actorRole: actor.role },
  });
  logServerEvent({
    category: "coach",
    action: "group_created",
    meta: { actorUserId: actor.id, groupId: result.rows[0].id, actorRole: actor.role },
  });

  void notifyGroupChanged(result.rows[0].id, "group");
  void notifyGroupConversationChanged(result.rows[0].id);

  return result.rows[0];
}

export async function updateCoachGroup(
  groupId: number,
  patch: { name?: string; programId?: number | null },
  actor: CoachCapableUser,
) {
  await ensureDatabase();
  await assertCanManageCoachGroup(actor, groupId);

  const current = await db.query<{
    name: string;
    program_id: number | null;
  }>(
    `SELECT name, program_id
     FROM coach_groups
     WHERE id = $1
     LIMIT 1`,
    [groupId],
  );
  const previous = current.rows[0];
  if (!previous) {
    throw new NotFoundError("Cohorte introuvable.");
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : previous.name;
  if (!nextName) {
    throw new ValidationError("Nom de cohorte requis.");
  }

  const nextProgramId =
    patch.programId !== undefined ? patch.programId : toNumericId(previous.program_id);

  if (nextProgramId !== null && patch.programId !== undefined) {
    const program = await db.query<{ id: number }>(
      `SELECT id FROM programs WHERE id = $1 LIMIT 1`,
      [nextProgramId],
    );
    if (program.rows.length === 0) {
      throw new ValidationError("Programme introuvable.");
    }
  }

  await db.query(
    `UPDATE coach_groups
     SET name = $2,
         program_id = $3
     WHERE id = $1`,
    [groupId, nextName, nextProgramId],
  );

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "group_updated",
    groupId,
    payload: {
      actorRole: actor.role,
      from: { name: previous.name, programId: toNumericId(previous.program_id) },
      to: { name: nextName, programId: nextProgramId },
    },
  });

  void notifyGroupChanged(groupId, "group");
  void notifyGroupConversationChanged(groupId);
}

export async function deleteCoachGroup(groupId: number, actor: CoachCapableUser) {
  await ensureDatabase();
  // Align with archiveCoachGroup: only the manager or an admin may delete.
  const allowed = await canManageCoachAssignments(actor, groupId);
  if (!allowed) {
    throw new ForbiddenError();
  }

  // The group row (and its coach assignments) disappears below, so the
  // recipients must be captured while they still exist.
  const staffIdsBeforeDelete = await resolveGroupStaffIds(groupId).catch(() => [] as number[]);

  await db.query(
    `DELETE FROM coach_groups
     WHERE id = $1`,
    [groupId],
  );

  await markCoachAction(actor.id);
  // The group no longer exists: linking the audit row to it would violate the
  // FK. Keep the deleted id in the payload for traceability.
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "group_deleted",
    payload: { actorRole: actor.role, deletedGroupId: groupId },
  });
  logServerEvent({
    category: "coach",
    action: "group_deleted",
    meta: { actorUserId: actor.id, groupId, actorRole: actor.role },
  });

  void notifyDashboardChanged(staffIdsBeforeDelete, "group");
}

export async function addUserToCoachGroup(
  groupId: number,
  userId: number,
  actor?: CoachCapableUser,
) {
  await ensureDatabase();
  if (actor) {
    await assertCanManageCoachGroup(actor, groupId);
  }

  const target = await db.query<{ role: UserRole }>(
    `SELECT role FROM users WHERE id = $1 LIMIT 1`,
    [userId],
  );
  if (!target.rows[0] || !isBeneficiary(target.rows[0].role)) {
    throw new ValidationError("Seuls les bénéficiaires peuvent être ajoutés à une cohorte.");
  }

  await db.query(
    `INSERT INTO coach_group_members (group_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (group_id, user_id) DO NOTHING`,
    [groupId, userId],
  );

  if (actor) {
    await markCoachAction(actor.id);
    await recordAuditEvent({
      actorUserId: actor.id,
      action: "group_member_added",
      targetUserId: userId,
      groupId,
      payload: { actorRole: actor.role },
    });
  }

  void notifyGroupChanged(groupId, "member");
  void notifyGroupConversationChanged(groupId, [userId]);
}

export async function removeUserFromCoachGroup(
  groupId: number,
  userId: number,
  actor?: CoachCapableUser,
) {
  await ensureDatabase();
  if (actor) {
    await assertCanManageCoachGroup(actor, groupId);
  }

  await db.query(
    `DELETE FROM coach_group_members
     WHERE group_id = $1 AND user_id = $2`,
    [groupId, userId],
  );

  if (actor) {
    await markCoachAction(actor.id);
    await recordAuditEvent({
      actorUserId: actor.id,
      action: "group_member_removed",
      targetUserId: userId,
      groupId,
      payload: { actorRole: actor.role },
    });
  }

  void notifyGroupChanged(groupId, "member");
  void notifyGroupConversationChanged(groupId, [userId]);
}

export async function addCoachToGroup(
  groupId: number,
  coachUserId: number,
  actor: CoachCapableUser,
) {
  await ensureDatabase();
  const allowed = await canManageCoachAssignments(actor, groupId);
  if (!allowed) {
    throw new ForbiddenError();
  }

  const userResult = await db.query<{ role: UserRole }>(
    `SELECT role
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [coachUserId],
  );

  const role = userResult.rows[0]?.role;
  if (!canCoach(role)) {
    throw new ValidationError("Seuls les comptes coach peuvent être attribués.");
  }

  await db.query(
    `INSERT INTO coach_group_coaches (group_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (group_id, user_id) DO NOTHING`,
    [groupId, coachUserId],
  );

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "group_coach_assigned",
    targetUserId: coachUserId,
    groupId,
    payload: { actorRole: actor.role },
  });

  void notifyGroupChanged(groupId, "group");
  void notifyGroupConversationChanged(groupId, [coachUserId]);
}

export async function removeCoachFromGroup(
  groupId: number,
  coachUserId: number,
  actor: CoachCapableUser,
) {
  await ensureDatabase();
  if (isCoach(actor.role) && actor.id === coachUserId) {
    throw new ValidationError("Un coach ne peut pas se retirer lui-même d'une cohorte attribuée.");
  }
  const allowed = await canRemoveCoachAssignmentFromGroup(actor, groupId);
  if (!allowed) {
    throw new ForbiddenError();
  }

  const staffIdsBeforeRemoval = await resolveGroupStaffIds(groupId).catch(() => [] as number[]);

  await db.query(
    `DELETE FROM coach_group_coaches
     WHERE group_id = $1
       AND user_id = $2`,
    [groupId, coachUserId],
  );

  await db.query(
    `UPDATE coach_groups
     SET manager_coach_user_id = NULL
     WHERE id = $1
       AND manager_coach_user_id = $2`,
    [groupId, coachUserId],
  );

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "group_coach_removed",
    targetUserId: coachUserId,
    groupId,
    payload: { actorRole: actor.role },
  });

  void notifyDashboardChanged(staffIdsBeforeRemoval, "group");
  void notifyGroupConversationChanged(groupId, [coachUserId]);
}

export async function setCoachGroupManager(
  groupId: number,
  coachUserId: number,
  actor: CoachCapableUser,
) {
  await ensureDatabase();
  await assertCanManageCoachGroup(actor, groupId);

  const membershipResult = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM coach_group_coaches
       INNER JOIN users ON users.id = coach_group_coaches.user_id
       WHERE coach_group_coaches.group_id = $1
         AND coach_group_coaches.user_id = $2
         AND users.role IN ('coach', 'admin')
     ) AS exists`,
    [groupId, coachUserId],
  );

  if (!membershipResult.rows[0]?.exists) {
    throw new ValidationError("Le manager doit être un coach déjà attribué à cette cohorte.");
  }

  await db.query(
    `UPDATE coach_groups
     SET manager_coach_user_id = $2
     WHERE id = $1`,
    [groupId, coachUserId],
  );

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "group_manager_changed",
    targetUserId: coachUserId,
    groupId,
  });

  void notifyGroupChanged(groupId, "group");
  void notifyGroupConversationChanged(groupId, [coachUserId]);
}

export async function archiveCoachGroup(
  groupId: number,
  archived: boolean,
  actor: CoachCapableUser,
) {
  await ensureDatabase();
  const allowed = await canManageCoachAssignments(actor, groupId);
  if (!allowed) {
    throw new ForbiddenError();
  }

  await db.query(
    `UPDATE coach_groups SET archived_at = CASE WHEN $2 THEN NOW() ELSE NULL END WHERE id = $1`,
    [groupId, archived],
  );

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: archived ? "group_archived" : "group_unarchived",
    groupId,
  });

  void notifyGroupChanged(groupId, "group");
  void notifyGroupConversationChanged(groupId);
}

async function assertCanEditBeneficiary(actor: CoachCapableUser, userId: number) {
  // Admin can edit anyone; a coach only users from a class they manage.
  if (isAdmin(actor.role)) return;

  const managedResult = await db.query<{ group_id: number }>(
    `SELECT coach_group_coaches.group_id
     FROM coach_group_coaches
     WHERE coach_group_coaches.user_id = $1`,
    [actor.id],
  );
  const managedGroupIds = new Set(managedResult.rows.map((r) => r.group_id));

  const membershipResult = await db.query<{ group_id: number }>(
    `SELECT group_id FROM coach_group_members WHERE user_id = $1`,
    [userId],
  );
  const hasSharedGroup = membershipResult.rows.some((r) => managedGroupIds.has(r.group_id));
  if (!hasSharedGroup) {
    throw new ForbiddenError();
  }
}

export async function setUserSearchGoal(
  userId: number,
  goal: SearchGoal,
  reason: string | undefined,
  actor: CoachCapableUser,
): Promise<void> {
  await ensureDatabase();
  await assertCanEditBeneficiary(actor, userId);

  await db.query(`UPDATE users SET search_goal = $1 WHERE id = $2`, [goal, userId]);

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "user_goal_changed",
    targetUserId: userId,
    payload: { goal, reason, actorRole: actor.role },
  });

  void notifyBeneficiaryChanged(userId, "user");
}

/**
 * Sets the beneficiary parcours step. The search goal is kept coherent with the
 * new step; the transition is recorded in the history.
 */
export async function setBeneficiaryStage(
  userId: number,
  stage: BeneficiaryStage,
  reason: string | undefined,
  actor: CoachCapableUser,
): Promise<void> {
  await ensureDatabase();
  await assertCanEditBeneficiary(actor, userId);

  const goal = stageToSearchGoal(stage);

  await db.query(`UPDATE users SET beneficiary_stage = $1, search_goal = $2 WHERE id = $3`, [
    stage,
    goal,
    userId,
  ]);
  await db.query(
    `INSERT INTO user_stage_history (user_id, stage, reason, created_by_user_id)
     VALUES ($1, $2, $3, $4)`,
    [userId, stage, reason ?? null, actor.id],
  );

  await markCoachAction(actor.id);
  await recordAuditEvent({
    actorUserId: actor.id,
    action: "user_stage_changed",
    targetUserId: userId,
    payload: { stage, goal, reason, actorRole: actor.role },
  });

  void notifyBeneficiaryChanged(userId, "user");
}
