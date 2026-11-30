import type { PoolClient } from "pg";
import { db } from "@/lib/server/db";
import type {
  CoachNoteAuthor,
  CoachPrivateNote,
  CoachSharedNote,
  JobApplication,
} from "@/types/application";
import type { Job } from "@/types/job";

export type Queryable = Pick<PoolClient, "query"> | NonNullable<typeof db>;

export type ApplicationRow = {
  id: number;
  user_id: number;
  job_id: string;
  position: number;
  status: JobApplication["status"];
  applied_at: string;
  follow_up_due_at: string | null;
  follow_up_enabled: boolean;
  last_follow_up_at: string | null;
  interview_at: string | null;
  interview_details: string | null;
  beneficiary_notes: string | null;
  proofs: string | null;
  source_type: string;
  updated_at: string;
  title: string | null;
  company: string | null;
  location: string | null;
  contract_type: string | null;
  url: string | null;
  publication_date: string | null;
  provider: string | null;
  external_job_id: string | null;
  pdf_url: string | null;
  description: string | null;
  raw_payload: Job | null;
};

export interface RelationalApplicationRecord {
  applicationId: number;
  userId: number;
  jobId: string;
  position: number;
  application: JobApplication;
}

export type PrivateNoteRow = {
  id: number;
  application_id: number;
  content: string;
  created_by_user_id: number | null;
  created_by_first_name: string;
  created_by_last_name: string;
  created_by_email: string;
  created_by_role: CoachNoteAuthor["role"];
  created_at: string;
  updated_at: string;
};

export type SharedNoteRow = {
  id: string;
  application_id: number;
  content: string;
  created_by_user_id: number | null;
  created_by_first_name: string;
  created_by_last_name: string;
  created_by_email: string;
  created_by_role: CoachNoteAuthor["role"];
  created_at: string;
  updated_at: string;
};

export type ContributorRow = {
  user_id: number | null;
  first_name: string;
  last_name: string;
  display_name: string;
  email: string | null;
  role: CoachNoteAuthor["role"];
};


export type ApplicationNotesAggregate = {
  privateNotesByApplication: Map<number, CoachPrivateNote>;
  sharedNotesByApplication: Map<number, CoachSharedNote[]>;
};
