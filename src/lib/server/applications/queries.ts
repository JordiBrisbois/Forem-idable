import { db } from "@/lib/server/db";
import type { JobApplication } from "@/types/application";
import { toNumericId } from "@/lib/server/common";
import type { Queryable, RelationalApplicationRecord } from "./types";
import type { ApplicationNotesAggregate, ApplicationRow } from "./types";
import { buildApplicationAggregate } from "./mapping";
import { loadApplicationNotesAggregate } from "./notes";

const applicationSelect = `SELECT applications.id,
        applications.user_id,
        applications.job_id,
        applications.position,
        applications.status,
        applications.applied_at,
        applications.follow_up_due_at,
        applications.follow_up_enabled,
        applications.last_follow_up_at,
        applications.interview_at,
        applications.interview_details,
        applications.beneficiary_notes,
        applications.proofs,
        applications.source_type,
        applications.updated_at,
        application_jobs.title,
        application_jobs.company,
        application_jobs.location,
        application_jobs.contract_type,
        application_jobs.url,
        application_jobs.publication_date,
        application_jobs.provider,
        application_jobs.external_job_id,
        application_jobs.pdf_url,
        application_jobs.description,
        application_jobs.raw_payload
 FROM applications
 LEFT JOIN application_jobs ON application_jobs.application_id = applications.id`;

async function loadApplicationRowsByClause(
  queryable: Queryable,
  clause: string,
  params: unknown[],
) {
  return queryable.query<ApplicationRow>(
    `${applicationSelect}
     ${clause}
     ORDER BY applications.user_id ASC, applications.position ASC, applications.created_at ASC`,
    params,
  );
}

function buildRelationalApplicationRecord(
  row: ApplicationRow,
  notesAggregate: ApplicationNotesAggregate,
): RelationalApplicationRecord {
  return {
    applicationId: toNumericId(row.id) ?? 0,
    userId: toNumericId(row.user_id) ?? 0,
    jobId: row.job_id,
    position: row.position,
    application: buildApplicationAggregate({
      row,
      privateNote: notesAggregate.privateNotesByApplication.get(row.id),
      sharedNotes: notesAggregate.sharedNotesByApplication.get(row.id) ?? [],
    }),
  };
}

async function loadApplicationsByClause(queryable: Queryable, clause: string, params: unknown[]) {
  const applicationsResult = await loadApplicationRowsByClause(queryable, clause, params);

  if (applicationsResult.rows.length === 0) {
    return new Map<number, JobApplication[]>();
  }

  const notesAggregate = await loadApplicationNotesAggregate(
    queryable,
    applicationsResult.rows.map((row) => row.id),
  );

  const applicationsByUser = new Map<number, JobApplication[]>();
  for (const row of applicationsResult.rows) {
    const record = buildRelationalApplicationRecord(row, notesAggregate);
    const userId = record.userId;
    applicationsByUser.set(userId, [...(applicationsByUser.get(userId) ?? []), record.application]);
  }

  return applicationsByUser;
}

async function loadApplicationRecordsByClause(
  queryable: Queryable,
  clause: string,
  params: unknown[],
): Promise<RelationalApplicationRecord[]> {
  const applicationsResult = await loadApplicationRowsByClause(queryable, clause, params);

  if (applicationsResult.rows.length === 0) {
    return [];
  }

  const notesAggregate = await loadApplicationNotesAggregate(
    queryable,
    applicationsResult.rows.map((row) => row.id),
  );

  return applicationsResult.rows.map((row) =>
    buildRelationalApplicationRecord(row, notesAggregate),
  );
}

export async function listApplicationsFromRelationalStore(userId: number) {
  return (
    (await loadApplicationsByClause(db, "WHERE applications.user_id = $1", [userId])).get(userId) ??
    []
  );
}

export async function listApplicationsFromRelationalStoreByUsers(userIds: number[]) {
  if (userIds.length === 0) return new Map<number, JobApplication[]>();
  return loadApplicationsByClause(db, "WHERE applications.user_id = ANY($1::bigint[])", [userIds]);
}

export async function loadApplicationFromRelationalStore(userId: number, jobId: string) {
  const record = await getRelationalApplicationRecordByUserAndJob(userId, jobId);
  return record?.application ?? null;
}

export async function listApplicationRecordsFromRelationalStoreByUsers(userIds: number[]) {
  if (userIds.length === 0) return [];
  return loadApplicationRecordsByClause(db, "WHERE applications.user_id = ANY($1::bigint[])", [
    userIds,
  ]);
}

export async function getRelationalApplicationRecordById(applicationId: number) {
  const records = await loadApplicationRecordsByClause(db, "WHERE applications.id = $1", [
    applicationId,
  ]);

  return records[0] ?? null;
}

export async function getRelationalApplicationRecordByUserAndJob(userId: number, jobId: string) {
  const records = await loadApplicationRecordsByClause(
    db,
    "WHERE applications.user_id = $1 AND applications.job_id = $2",
    [userId, jobId],
  );

  return records[0] ?? null;
}
