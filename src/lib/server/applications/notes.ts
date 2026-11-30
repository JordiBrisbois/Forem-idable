import { toIsoOrNow } from "@/lib/server/common";
import type { CoachNoteAuthor, CoachPrivateNote, CoachSharedNote } from "@/types/application";
import type { ContributorRow, PrivateNoteRow, SharedNoteRow, Queryable } from "./types";
import type { ApplicationNotesAggregate } from "./types";
import { buildAuthorFromNoteRow, toContributorAuthor } from "./mapping";

export async function loadApplicationNotesAggregate(
  queryable: Queryable,
  applicationIds: number[]
): Promise<ApplicationNotesAggregate> {
  const [privateNotesResult, privateContributorsResult, sharedNotesResult, sharedContributorsResult] =
    await Promise.all([
      queryable.query<PrivateNoteRow>(
        `SELECT id,
                application_id,
                content,
                created_by_user_id,
                created_by_first_name,
                created_by_last_name,
                created_by_email,
                created_by_role,
                created_at,
                updated_at
         FROM application_private_notes
         WHERE application_id = ANY($1::bigint[])`,
        [applicationIds]
      ),
      queryable.query<ContributorRow & { private_note_id: number }>(
        `SELECT private_note_id,
                user_id,
                first_name,
                last_name,
                display_name,
                email,
                role
         FROM application_private_note_contributors
         WHERE private_note_id IN (
           SELECT id
           FROM application_private_notes
           WHERE application_id = ANY($1::bigint[])
         )`,
        [applicationIds]
      ),
      queryable.query<SharedNoteRow>(
        `SELECT id,
                application_id,
                content,
                created_by_user_id,
                created_by_first_name,
                created_by_last_name,
                created_by_email,
                created_by_role,
                created_at,
                updated_at
         FROM application_shared_notes
         WHERE application_id = ANY($1::bigint[])
         ORDER BY created_at ASC, id ASC`,
        [applicationIds]
      ),
      queryable.query<ContributorRow & { shared_note_id: string }>(
        `SELECT shared_note_id,
                user_id,
                first_name,
                last_name,
                display_name,
                email,
                role
         FROM application_shared_note_contributors
         WHERE shared_note_id IN (
           SELECT id
           FROM application_shared_notes
           WHERE application_id = ANY($1::bigint[])
         )`,
        [applicationIds]
      ),
    ]);

  const privateContributorsByNote = new Map<number, CoachNoteAuthor[]>();
  for (const row of privateContributorsResult.rows) {
    privateContributorsByNote.set(row.private_note_id, [
      ...(privateContributorsByNote.get(row.private_note_id) ?? []),
      toContributorAuthor(row),
    ]);
  }

  const privateNotesByApplication = new Map<number, CoachPrivateNote>();
  for (const row of privateNotesResult.rows) {
    privateNotesByApplication.set(row.application_id, {
      content: row.content,
      createdAt: toIsoOrNow(row.created_at),
      updatedAt: toIsoOrNow(row.updated_at),
      createdBy: buildAuthorFromNoteRow(row),
      contributors: privateContributorsByNote.get(row.id) ?? [buildAuthorFromNoteRow(row)],
    });
  }

  const sharedContributorsByNote = new Map<string, CoachNoteAuthor[]>();
  for (const row of sharedContributorsResult.rows) {
    sharedContributorsByNote.set(row.shared_note_id, [
      ...(sharedContributorsByNote.get(row.shared_note_id) ?? []),
      toContributorAuthor(row),
    ]);
  }

  const sharedNotesByApplication = new Map<number, CoachSharedNote[]>();
  for (const row of sharedNotesResult.rows) {
    sharedNotesByApplication.set(row.application_id, [
      ...(sharedNotesByApplication.get(row.application_id) ?? []),
      {
        id: row.id,
        content: row.content,
        createdAt: toIsoOrNow(row.created_at),
        updatedAt: toIsoOrNow(row.updated_at),
        createdBy: buildAuthorFromNoteRow(row),
        contributors: sharedContributorsByNote.get(row.id) ?? [buildAuthorFromNoteRow(row)],
      },
    ]);
  }

  return {
    privateNotesByApplication,
    sharedNotesByApplication,
  };
}
