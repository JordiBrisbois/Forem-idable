// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import {
  addCoachToGroup,
  addUserToCoachGroup,
  archiveCoachGroup,
  canAccessCoachUser,
  canManageCoachAssignments,
  canManageCoachGroup,
  createCoachGroup,
  deleteCoachGroup,
  getManagedGroupIdsForCoach,
  removeCoachFromGroup,
  removeUserFromCoachGroup,
  setCoachGroupManager,
  updateCoachGroup,
} from "@/lib/server/coachGroups";
import { db } from "@/lib/server/db";
import {
  addGroupCoach,
  addGroupMember,
  createCoachGroup as insertCoachGroup,
  createGroupWithCoachAndMember,
  createUser,
  describeWithDatabase,
  resetDatabase,
} from "@/lib/server/testFixtures";

/**
 * These functions decide who may read a beneficiary's data, so the matrix is
 * worth checking against real rows: the queries join group membership and coach
 * assignment, which a mock can only pretend to reproduce.
 */
describeWithDatabase("coachGroups permissions (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("lets an assigned coach manage the group, and nobody else", async () => {
    const { coach, groupId } = await createGroupWithCoachAndMember();
    const otherCoach = await createUser({ role: "coach" });
    const admin = await createUser({ role: "admin" });

    expect(await canManageCoachGroup(coach, groupId)).toBe(true);
    expect(await canManageCoachGroup(otherCoach, groupId)).toBe(false);
    // Admins short-circuit before touching the database.
    expect(await canManageCoachGroup(admin, groupId)).toBe(true);
  });

  it("lets any assigned coach change assignments, not just the responsable", async () => {
    const manager = await createUser({ role: "coach" });
    const assignedCoach = await createUser({ role: "coach" });
    const groupId = await insertCoachGroup({ createdBy: manager, managerCoachUserId: manager.id });
    // The manager is always on the coach roster too, as createCoachGroup does.
    await addGroupCoach(groupId, manager.id);
    await addGroupCoach(groupId, assignedCoach.id);

    // The "responsable" is a label (ADR-0015): any coach of the cohort manages it.
    expect(await canManageCoachGroup(assignedCoach, groupId)).toBe(true);
    expect(await canManageCoachAssignments(assignedCoach, groupId)).toBe(true);
    expect(await canManageCoachAssignments(manager, groupId)).toBe(true);

    const outsider = await createUser({ role: "coach" });
    expect(await canManageCoachAssignments(outsider, groupId)).toBe(false);
  });

  it("scopes a coach's visibility to their own group members", async () => {
    const { coach, member, groupId } = await createGroupWithCoachAndMember();
    const otherCoach = await createUser({ role: "coach" });
    const otherMember = await createUser();
    const otherGroupId = await insertCoachGroup({ createdBy: otherCoach });
    await addGroupCoach(otherGroupId, otherCoach.id);
    await addGroupMember(otherGroupId, otherMember.id);

    expect(groupId).not.toBe(otherGroupId);
    expect(await canAccessCoachUser(coach, member.id)).toBe(true);
    expect(await canAccessCoachUser(coach, otherMember.id)).toBe(false);
    expect(await canAccessCoachUser(otherCoach, member.id)).toBe(false);
  });

  it("creates a group and grants access through the real write path", async () => {
    const coach = await createUser({ role: "coach" });
    const beneficiary = await createUser();

    const created = await createCoachGroup("Groupe retour à l'emploi", coach);
    const groupId = Number(created.id);
    await addUserToCoachGroup(groupId, beneficiary.id, coach);

    expect(await canManageCoachGroup(coach, groupId)).toBe(true);
    expect(await canAccessCoachUser(coach, beneficiary.id)).toBe(true);
    expect(await getManagedGroupIdsForCoach(coach.id)).toContain(groupId);

    // Regression: the manager check used to compare a bigint string with a
    // number, so a group creator could not archive their own group.
    await expect(archiveCoachGroup(groupId, true, coach)).resolves.toBeUndefined();

    await removeUserFromCoachGroup(groupId, beneficiary.id, coach);
    expect(await canAccessCoachUser(coach, beneficiary.id)).toBe(false);
  });

  it("forbids group writes from a coach who does not manage it", async () => {
    const { groupId } = await createGroupWithCoachAndMember();
    const outsider = await createUser({ role: "coach" });
    const candidate = await createUser();

    await expect(addUserToCoachGroup(groupId, candidate.id, outsider)).rejects.toThrow(
      "Forbidden"
    );
    await expect(addCoachToGroup(groupId, outsider.id, outsider)).rejects.toThrow("Forbidden");
    await expect(archiveCoachGroup(groupId, true, outsider)).rejects.toThrow("Forbidden");
  });

  it("lets an admin remove themselves as coach and delete the group", async () => {
    const admin = await createUser({ role: "admin" });
    const created = await createCoachGroup("Groupe admin", admin);
    const groupId = Number(created.id);

    await expect(removeCoachFromGroup(groupId, admin.id, admin)).resolves.toBeUndefined();
    await expect(deleteCoachGroup(groupId, admin)).resolves.toBeUndefined();
  });

  it("renames a group and reassigns its program, leaving the program untouched when omitted", async () => {
    const { coach, groupId } = await createGroupWithCoachAndMember();

    await updateCoachGroup(groupId, { name: "Promo renommée" }, coach);
    let row = await db.query<{ name: string; program_id: string | null }>(
      "SELECT name, program_id FROM coach_groups WHERE id = $1",
      [groupId]
    );
    expect(row.rows[0]?.name).toBe("Promo renommée");
    expect(row.rows[0]?.program_id).toBeNull();

    // Only the program: the name must survive.
    await updateCoachGroup(groupId, { programId: null }, coach);
    row = await db.query<{ name: string; program_id: string | null }>(
      "SELECT name, program_id FROM coach_groups WHERE id = $1",
      [groupId]
    );
    expect(row.rows[0]?.name).toBe("Promo renommée");

    const event = await db.query<{ action: string }>(
      "SELECT action FROM audit_logs WHERE group_id = $1 AND action = 'group_updated' ORDER BY id DESC LIMIT 1",
      [groupId]
    );
    expect(event.rows[0]?.action).toBe("group_updated");
  });

  it("forbids renaming a group from a coach who does not belong to it", async () => {
    const { groupId } = await createGroupWithCoachAndMember();
    const outsider = await createUser({ role: "coach" });

    await expect(updateCoachGroup(groupId, { name: "Nope" }, outsider)).rejects.toThrow(
      "Forbidden"
    );
  });

  it("lets an assigned coach set a manager, but not a coach outside the group", async () => {
    const manager = await createUser({ role: "coach" });
    const assignedCoach = await createUser({ role: "coach" });
    const groupId = await insertCoachGroup({
      createdBy: manager,
      managerCoachUserId: manager.id,
    });
    // The manager is always on the coach roster too, as createCoachGroup does.
    await addGroupCoach(groupId, manager.id);
    await addGroupCoach(groupId, assignedCoach.id);

    // A plain assigned coach may now designate the manager.
    await expect(setCoachGroupManager(groupId, manager.id, assignedCoach)).resolves.toBeUndefined();

    const outsider = await createUser({ role: "coach" });
    await expect(setCoachGroupManager(groupId, outsider.id, outsider)).rejects.toThrow(
      "Forbidden"
    );
  });

  it("refuses a manager who is not already assigned to the group", async () => {
    const { coach, groupId } = await createGroupWithCoachAndMember();
    const stranger = await createUser({ role: "coach" });

    await expect(setCoachGroupManager(groupId, stranger.id, coach)).rejects.toThrow(
      "déjà attribué"
    );
  });
});