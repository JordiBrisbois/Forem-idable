import { normalizeContractType } from "@/lib/contractType";
import { inferApplicationSourceType } from "@/lib/applications/sourceType";
import { formatCoachAuthorName } from "@/lib/coachNotes";
import {
  splitDisplayName,
  toIsoOrNow,
  toIsoOrNull,
  toNumericId,
} from "@/lib/server/common";
import type { CoachNoteAuthor, CoachPrivateNote, CoachSharedNote, JobApplication } from "@/types/application";
import type { Job } from "@/types/job";
import type {
  ApplicationRow,
  ContributorRow,
  PrivateNoteRow,
  SharedNoteRow,
} from "./types";

export function normalizeJobSource(value: string | null | undefined): Job["source"] {
  if (value === "forem" || value === "linkedin" || value === "indeed" || value === "adzuna") {
    return value;
  }

  return "forem";
}

export function toAuthorSnapshot(author: CoachNoteAuthor) {
  return {
    userId: author.role === "system" ? null : author.id,
    firstName: author.firstName,
    lastName: author.lastName,
    email: author.email,
    role: author.role,
    displayName: formatCoachAuthorName(author),
  };
}

export function toContributorAuthor(row: ContributorRow): CoachNoteAuthor {
  const inferred = splitDisplayName(row.display_name);
  return {
    id: toNumericId(row.user_id) ?? 0,
    firstName: row.first_name || inferred.firstName,
    lastName: row.last_name || inferred.lastName,
    email: row.email ?? "",
    role: row.role,
  };
}

export function buildAuthorFromNoteRow(row: PrivateNoteRow | SharedNoteRow): CoachNoteAuthor {
  return {
    id: toNumericId(row.created_by_user_id) ?? 0,
    firstName: row.created_by_first_name,
    lastName: row.created_by_last_name,
    email: row.created_by_email,
    role: row.created_by_role,
  };
}

export function buildJob(row: ApplicationRow): Job {
  const rawPayload =
    row.raw_payload && typeof row.raw_payload === "object" && !Array.isArray(row.raw_payload)
      ? row.raw_payload
      : null;

  return {
    ...(rawPayload ?? {}),
    id: row.job_id,
    title: row.title ?? rawPayload?.title ?? "Sans intitulé",
    company: row.company ?? rawPayload?.company,
    location: row.location ?? rawPayload?.location ?? "Non precise",
    contractType: normalizeContractType(row.contract_type ?? rawPayload?.contractType),
    publicationDate: toIsoOrNow(row.publication_date ?? rawPayload?.publicationDate ?? null),
    url: row.url ?? rawPayload?.url ?? "#",
    source: normalizeJobSource(row.provider ?? rawPayload?.source),
    pdfUrl: row.pdf_url ?? rawPayload?.pdfUrl,
    description: row.description ?? rawPayload?.description,
  };
}

export function buildApplicationAggregate(input: {
  row: ApplicationRow;
  privateNote: CoachPrivateNote | undefined;
  sharedNotes: CoachSharedNote[];
}): JobApplication {
  return {
    job: buildJob(input.row),
    appliedAt: toIsoOrNow(input.row.applied_at),
    followUpDueAt: toIsoOrNull(input.row.follow_up_due_at) ?? toIsoOrNow(input.row.applied_at),
    followUpEnabled: input.row.follow_up_enabled,
    lastFollowUpAt: toIsoOrNull(input.row.last_follow_up_at),
    status: input.row.status,
    sourceType: inferApplicationSourceType({
      sourceType:
        input.row.source_type === "manual" || input.row.source_type === "tracked"
          ? input.row.source_type
          : undefined,
      job: {
        id: input.row.job_id,
        url: input.row.url ?? "",
      },
    }),
    notes: input.row.beneficiary_notes,
    proofs: input.row.proofs,
    privateCoachNote: input.privateNote,
    sharedCoachNotes: input.sharedNotes,
    interviewAt: toIsoOrNull(input.row.interview_at),
    interviewDetails: input.row.interview_details,
    updatedAt: toIsoOrNow(input.row.updated_at),
  };
}
