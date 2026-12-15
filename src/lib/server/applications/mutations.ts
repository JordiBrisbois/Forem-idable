import { inferApplicationSourceType } from "@/lib/applications/sourceType";
import { toIsoOrNow } from "@/lib/server/common";
import type { ApplicationSourceType } from "@/lib/applications/sourceType";
import type { CoachPrivateNote, CoachSharedNote, JobApplication } from "@/types/application";
import type { Job } from "@/types/job";
import type { Queryable } from "./types";
import { toAuthorSnapshot } from "./mapping";

async function upsertApplicationShell(
  queryable: Queryable,
  input: {
    userId: number;
    position: number;
    application: JobApplication;
    sourceType: ApplicationSourceType;
  },
) {
  const result = await queryable.query<{ id: number }>(
    `INSERT INTO applications (
       user_id,
       job_id,
       position,
       status,
       applied_at,
       follow_up_due_at,
       follow_up_enabled,
       last_follow_up_at,
       interview_at,
       interview_details,
       beneficiary_notes,
       proofs,
       source_type,
       updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     ON CONFLICT (user_id, job_id)
     DO UPDATE SET
       position = EXCLUDED.position,
       status = EXCLUDED.status,
       applied_at = EXCLUDED.applied_at,
       follow_up_due_at = EXCLUDED.follow_up_due_at,
       follow_up_enabled = EXCLUDED.follow_up_enabled,
       last_follow_up_at = EXCLUDED.last_follow_up_at,
       interview_at = EXCLUDED.interview_at,
       interview_details = EXCLUDED.interview_details,
       beneficiary_notes = EXCLUDED.beneficiary_notes,
       proofs = EXCLUDED.proofs,
       source_type = EXCLUDED.source_type,
       updated_at = EXCLUDED.updated_at
     RETURNING id`,
    [
      input.userId,
      input.application.job.id,
      input.position,
      input.application.status,
      toIsoOrNow(input.application.appliedAt),
      input.application.followUpDueAt ? toIsoOrNow(input.application.followUpDueAt) : null,
      input.application.followUpEnabled !== false,
      input.application.lastFollowUpAt,
      input.application.interviewAt,
      input.application.interviewDetails?.trim() || null,
      input.application.notes?.trim() || null,
      input.application.proofs?.trim() || null,
      input.sourceType,
      toIsoOrNow(input.application.updatedAt),
    ],
  );

  return result.rows[0].id;
}

async function upsertApplicationJob(queryable: Queryable, applicationId: number, job: Job) {
  await queryable.query(
    `INSERT INTO application_jobs (
       application_id,
       provider,
       external_job_id,
       title,
       company,
       location,
       contract_type,
       url,
       publication_date,
       pdf_url,
       description,
       raw_payload
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
     ON CONFLICT (application_id)
     DO UPDATE SET
       provider = EXCLUDED.provider,
       external_job_id = EXCLUDED.external_job_id,
       title = EXCLUDED.title,
       company = EXCLUDED.company,
       location = EXCLUDED.location,
       contract_type = EXCLUDED.contract_type,
       url = EXCLUDED.url,
       publication_date = EXCLUDED.publication_date,
       pdf_url = EXCLUDED.pdf_url,
       description = EXCLUDED.description,
       raw_payload = EXCLUDED.raw_payload`,
    [
      applicationId,
      job.source,
      job.id,
      job.title,
      job.company?.trim() || null,
      job.location,
      job.contractType,
      job.url,
      job.publicationDate ? toIsoOrNow(job.publicationDate) : null,
      job.pdfUrl ?? null,
      job.description?.trim() || null,
      JSON.stringify(job),
    ],
  );
}

async function replacePrivateNote(
  queryable: Queryable,
  applicationId: number,
  privateNote: CoachPrivateNote | undefined,
) {
  const existingResult = await queryable.query<{ id: number }>(
    `SELECT id
     FROM application_private_notes
     WHERE application_id = $1
     LIMIT 1`,
    [applicationId],
  );
  const existingNoteId = existingResult.rows[0]?.id ?? null;

  if (!privateNote || !privateNote.content.trim()) {
    if (existingNoteId) {
      await queryable.query(`DELETE FROM application_private_notes WHERE id = $1`, [
        existingNoteId,
      ]);
    }
    return;
  }

  const creator = toAuthorSnapshot(privateNote.createdBy);
  const noteResult = await queryable.query<{ id: number }>(
    `INSERT INTO application_private_notes (
       application_id,
       content,
       created_by_user_id,
       created_by_first_name,
       created_by_last_name,
       created_by_email,
       created_by_role,
       created_at,
       updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (application_id)
     DO UPDATE SET
       content = EXCLUDED.content,
       created_by_user_id = EXCLUDED.created_by_user_id,
       created_by_first_name = EXCLUDED.created_by_first_name,
       created_by_last_name = EXCLUDED.created_by_last_name,
       created_by_email = EXCLUDED.created_by_email,
       created_by_role = EXCLUDED.created_by_role,
       created_at = EXCLUDED.created_at,
       updated_at = EXCLUDED.updated_at
     RETURNING id`,
    [
      applicationId,
      privateNote.content.trim(),
      creator.userId,
      creator.firstName,
      creator.lastName,
      creator.email,
      creator.role,
      toIsoOrNow(privateNote.createdAt),
      toIsoOrNow(privateNote.updatedAt),
    ],
  );

  const noteId = noteResult.rows[0].id;
  await queryable.query(
    `DELETE FROM application_private_note_contributors
     WHERE private_note_id = $1`,
    [noteId],
  );

  for (const contributor of privateNote.contributors) {
    const snapshot = toAuthorSnapshot(contributor);
    await queryable.query(
      `INSERT INTO application_private_note_contributors (
         private_note_id,
         user_id,
         first_name,
         last_name,
         display_name,
         email,
         role
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        noteId,
        snapshot.userId,
        snapshot.firstName,
        snapshot.lastName,
        snapshot.displayName,
        snapshot.email || null,
        snapshot.role,
      ],
    );
  }
}

async function replaceSharedNotes(
  queryable: Queryable,
  applicationId: number,
  sharedNotes: CoachSharedNote[] | undefined,
) {
  await queryable.query(`DELETE FROM application_shared_notes WHERE application_id = $1`, [
    applicationId,
  ]);

  for (const note of sharedNotes ?? []) {
    if (!note.content.trim()) {
      continue;
    }

    const sharedNoteId = note.id;
    const creator = toAuthorSnapshot(note.createdBy);
    await queryable.query(
      `INSERT INTO application_shared_notes (
         id,
         application_id,
         content,
         created_by_user_id,
         created_by_first_name,
         created_by_last_name,
         created_by_email,
         created_by_role,
         created_at,
         updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        sharedNoteId,
        applicationId,
        note.content.trim(),
        creator.userId,
        creator.firstName,
        creator.lastName,
        creator.email,
        creator.role,
        toIsoOrNow(note.createdAt),
        toIsoOrNow(note.updatedAt),
      ],
    );

    for (const contributor of note.contributors) {
      const snapshot = toAuthorSnapshot(contributor);
      await queryable.query(
        `INSERT INTO application_shared_note_contributors (
           shared_note_id,
           user_id,
           first_name,
           last_name,
           display_name,
           email,
           role
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          sharedNoteId,
          snapshot.userId,
          snapshot.firstName,
          snapshot.lastName,
          snapshot.displayName,
          snapshot.email || null,
          snapshot.role,
        ],
      );
    }
  }
}

export async function saveApplicationToRelationalStore(
  queryable: Queryable,
  input: {
    userId: number;
    position: number;
    application: JobApplication;
    sourceType?: ApplicationSourceType;
  },
) {
  const applicationId = await upsertApplicationShell(queryable, {
    userId: input.userId,
    position: input.position,
    application: input.application,
    sourceType: input.sourceType ?? "tracked",
  });

  await upsertApplicationJob(queryable, applicationId, input.application.job);
  await replacePrivateNote(queryable, applicationId, input.application.privateCoachNote);
  await replaceSharedNotes(queryable, applicationId, input.application.sharedCoachNotes);
}

export async function replaceApplicationsInRelationalStore(
  queryable: Queryable,
  userId: number,
  applications: JobApplication[],
) {
  await queryable.query(`DELETE FROM applications WHERE user_id = $1`, [userId]);

  for (const [position, application] of applications.entries()) {
    await saveApplicationToRelationalStore(queryable, {
      userId,
      position,
      application,
      sourceType: inferApplicationSourceType(application),
    });
  }
}

export async function deleteApplicationFromRelationalStore(
  queryable: Queryable,
  userId: number,
  jobId: string,
) {
  await queryable.query(
    `DELETE FROM applications
     WHERE user_id = $1 AND job_id = $2`,
    [userId, jobId],
  );
}
