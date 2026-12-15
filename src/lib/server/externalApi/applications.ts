import { inferApplicationSourceType } from "@/lib/applications/sourceType";
import {
  getRelationalApplicationRecordById,
  getRelationalApplicationRecordByUserAndJob,
  listApplicationRecordsFromRelationalStoreByUsers,
  saveApplicationToRelationalStore,
} from "@/lib/server/applicationStore";
import {
  createTrackedApplicationForUser,
  deleteApplicationForUser,
  updateApplicationForUser,
} from "@/lib/server/applications";
import { canAccessCoachUser } from "@/lib/server/coach";
import { isAdmin } from "@/lib/authz";
import { db } from "@/lib/server/db";
import { ForbiddenError, NotFoundError } from "@/lib/server/errors";
import { ApplicationPatchInput, normalizeApplicationPatch } from "@/lib/server/requestSchemas";
import {
  ExternalApiActor,
  ExternalApiApplicationDetail,
  ExternalApiApplicationsResponse,
  ExternalApiFilters,
  ExternalApiMutationResponse,
} from "@/types/externalApi";
import { JobApplication } from "@/types/application";
import { Job } from "@/types/job";
import {
  buildStats,
  isDue,
  isInterviewScheduled,
  loadDashboard,
  matchesApplicationFilters,
  normalizeLimit,
  normalizeOffset,
  sanitizeApplicationForList,
  toApplicationDetail,
  toApplicationRow,
  type ScopedUserIdentity,
} from "./core";

export async function getScopedApplicationRows(
  actor: ExternalApiActor,
  filters: ExternalApiFilters = {},
) {
  const dashboard = await loadDashboard(actor, {
    userId: filters.userId,
    groupId: filters.groupId,
    role: filters.role,
  });
  const usersById = new Map(dashboard.users.map((user) => [user.id, user]));
  let rows: import("@/types/externalApi").ExternalApiApplicationRow[];

  try {
    const records = await listApplicationRecordsFromRelationalStoreByUsers(
      dashboard.users.map((user) => user.id),
    );

    rows = records
      .map((record) => {
        const user = usersById.get(record.userId);
        return user ? toApplicationRow(record, user) : null;
      })
      .filter((row): row is import("@/types/externalApi").ExternalApiApplicationRow =>
        Boolean(row),
      );
  } catch {
    rows = dashboard.users.flatMap((user) =>
      user.applications.map((application, index) => ({
        applicationId: index + 1,
        userId: user.id,
        userEmail: user.email,
        userFirstName: user.firstName,
        userLastName: user.lastName,
        userRole: user.role,
        groupIds: user.groupIds,
        groupNames: user.groupNames,
        isFollowUpDue: isDue(
          application.status,
          application.followUpDueAt,
          application.followUpEnabled,
        ),
        isInterviewScheduled: isInterviewScheduled(application.interviewAt),
        application,
      })),
    );
  }

  rows = rows.filter((row) => matchesApplicationFilters(row, filters));

  return { dashboard, rows, usersById };
}

export async function requireScopedUser(actor: ExternalApiActor, userId: number) {
  if (isAdmin(actor.role)) return true;
  return canAccessCoachUser(actor, userId);
}

/**
 * Loads one user's identity and their visible groups for an application row.
 *
 * This is the detail-path counterpart of the dashboard: instead of rebuilding
 * the whole coach dashboard to render a single application, it queries the
 * target user (`WHERE users.id = $1`) and only the groups that user belongs to
 * *and* the actor may see. Returns null when the user is outside the actor's
 * scope, preserving the previous "not visible" behaviour.
 */
export async function loadScopedUserIdentity(
  actor: ExternalApiActor,
  userId: number,
): Promise<ScopedUserIdentity | null> {
  const userResult = await db.query<{
    id: number | string;
    email: string;
    first_name: string;
    last_name: string;
    role: ScopedUserIdentity["role"];
  }>(
    `SELECT id, email, first_name, last_name, role
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId],
  );

  const row = userResult.rows[0];
  if (!row) return null;

  const groupsResult = await db.query<{
    id: number | string;
    name: string;
  }>(
    `SELECT coach_groups.id, coach_groups.name
     FROM coach_group_members
     INNER JOIN coach_groups ON coach_groups.id = coach_group_members.group_id
     WHERE coach_group_members.user_id = $1
       AND (
         $2
         OR coach_group_members.group_id IN (
           SELECT group_id
           FROM coach_group_coaches
           WHERE user_id = $3
         )
       )
     ORDER BY coach_groups.name ASC`,
    [userId, isAdmin(actor.role), actor.id],
  );

  // A coach only sees users who share at least one of their groups; an admin
  // sees everyone. Enforce it here so the detail path cannot leak a user.
  if (!isAdmin(actor.role) && groupsResult.rows.length === 0) {
    return null;
  }

  return {
    id: Number(row.id),
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    groupIds: groupsResult.rows.map((group) => Number(group.id)),
    groupNames: groupsResult.rows.map((group) => group.name),
  };
}

export function normalizeExternalJob(input: Partial<Job> & { id?: string; title?: string }) {
  return {
    id: input.id?.trim() || "",
    title: input.title?.trim() || "",
    company: input.company?.trim() || undefined,
    location: input.location?.trim() || "Non prÃ©cisÃ©",
    contractType: input.contractType?.trim() || "Non prÃ©cisÃ©",
    publicationDate: input.publicationDate?.trim() || new Date().toISOString(),
    url: input.url?.trim() || "#",
    description: input.description?.trim() || undefined,
    source: input.source ?? "forem",
    pdfUrl: input.pdfUrl?.trim() || undefined,
  } satisfies Job;
}

export async function persistApplicationRecord(
  record: { userId: number; position: number },
  application: JobApplication,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    await saveApplicationToRelationalStore(client, {
      userId: record.userId,
      position: record.position,
      application,
      sourceType: inferApplicationSourceType(application),
    });
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getExternalApplications(
  actor: ExternalApiActor,
  filters: ExternalApiFilters = {},
): Promise<ExternalApiApplicationsResponse> {
  const { dashboard, rows } = await getScopedApplicationRows(actor, filters);
  const offset = normalizeOffset(filters.offset);
  const limit = normalizeLimit(filters.limit, 500);

  return {
    actor,
    stats: buildStats(dashboard.users),
    applications: rows
      .slice(offset, offset + limit)
      .map((row) => sanitizeApplicationForList(row, filters)),
  };
}

export async function getExternalApplicationDetail(
  actor: ExternalApiActor,
  applicationId: number,
): Promise<ExternalApiApplicationDetail | null> {
  const record = await getRelationalApplicationRecordById(applicationId);
  if (!record) return null;

  const user = await loadScopedUserIdentity(actor, record.userId);
  if (!user) return null;

  return toApplicationDetail(record, user);
}

export async function upsertExternalApplication(
  actor: ExternalApiActor,
  input: {
    match: { userId: number; jobId: string };
    data: Partial<
      Pick<
        JobApplication,
        | "status"
        | "notes"
        | "proofs"
        | "interviewAt"
        | "interviewDetails"
        | "lastFollowUpAt"
        | "followUpDueAt"
        | "followUpEnabled"
        | "appliedAt"
      >
    > & { job: Partial<Job> & { title: string } };
  },
): Promise<ExternalApiMutationResponse> {
  const allowed = await requireScopedUser(actor, input.match.userId);
  if (!allowed) throw new ForbiddenError();

  const existing = await getRelationalApplicationRecordByUserAndJob(
    input.match.userId,
    input.match.jobId,
  );

  if (!existing) {
    await createTrackedApplicationForUser({
      userId: input.match.userId,
      job: normalizeExternalJob({
        ...input.data.job,
        id: input.match.jobId,
      }),
      appliedAt: input.data.appliedAt,
      status: input.data.status,
      notes: input.data.notes ?? undefined,
      proofs: input.data.proofs ?? undefined,
      interviewAt: input.data.interviewAt ?? undefined,
      interviewDetails: input.data.interviewDetails ?? undefined,
    });

    if (
      input.data.followUpDueAt ||
      input.data.followUpEnabled !== undefined ||
      input.data.lastFollowUpAt
    ) {
      await updateApplicationForUser({
        userId: input.match.userId,
        jobId: input.match.jobId,
        patch: {
          followUpDueAt: input.data.followUpDueAt,
          followUpEnabled: input.data.followUpEnabled,
          lastFollowUpAt: input.data.lastFollowUpAt,
        },
      });
    }

    const detail = await getExternalApplicationDetail(
      actor,
      (await getRelationalApplicationRecordByUserAndJob(input.match.userId, input.match.jobId))
        ?.applicationId ?? 0,
    );
    if (!detail) {
      throw new NotFoundError("Candidature introuvable.");
    }

    return {
      actor,
      created: true,
      application: detail,
    };
  }

  await updateApplicationForUser({
    userId: input.match.userId,
    jobId: input.match.jobId,
    patch: {
      status: input.data.status,
      notes: input.data.notes,
      proofs: input.data.proofs,
      interviewAt: input.data.interviewAt,
      interviewDetails: input.data.interviewDetails,
      lastFollowUpAt: input.data.lastFollowUpAt,
      followUpDueAt: input.data.followUpDueAt,
      followUpEnabled: input.data.followUpEnabled,
      appliedAt: input.data.appliedAt,
      job: input.data.job
        ? {
            ...normalizeExternalJob({
              ...input.data.job,
              id: input.match.jobId,
            }),
          }
        : undefined,
    },
  });

  const detail = await getExternalApplicationDetail(actor, existing.applicationId);
  if (!detail) {
    throw new NotFoundError("Candidature introuvable.");
  }

  return {
    actor,
    created: false,
    application: detail,
  };
}

export async function patchExternalApplication(
  actor: ExternalApiActor,
  applicationId: number,
  patch: ApplicationPatchInput,
): Promise<ExternalApiMutationResponse> {
  const record = await getRelationalApplicationRecordById(applicationId);
  if (!record) throw new NotFoundError("Candidature introuvable.");

  const allowed = await requireScopedUser(actor, record.userId);
  if (!allowed) throw new ForbiddenError();

  await updateApplicationForUser({
    userId: record.userId,
    jobId: record.jobId,
    patch: normalizeApplicationPatch(record.jobId, patch),
  });

  const detail = await getExternalApplicationDetail(actor, applicationId);
  if (!detail) throw new NotFoundError("Candidature introuvable.");

  return { actor, application: detail };
}

export async function deleteExternalApplication(actor: ExternalApiActor, applicationId: number) {
  const record = await getRelationalApplicationRecordById(applicationId);
  if (!record) throw new NotFoundError("Candidature introuvable.");

  const allowed = await requireScopedUser(actor, record.userId);
  if (!allowed) throw new ForbiddenError();

  await deleteApplicationForUser(record.userId, record.jobId);
}
