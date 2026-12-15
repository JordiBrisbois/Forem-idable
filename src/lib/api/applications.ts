import { get, post, patch as patchRequest, del } from "@/lib/api/client";
import { JobApplication, JobApplicationPatch } from "@/types/application";
import { Job } from "@/types/job";

export function fetchApplications() {
  return get<{ applications?: JobApplication[] }>("/api/applications", { cache: "no-store" });
}

/**
 * Search results carry display-only fields (`duplicateKey`, `duplicateCount`,
 * `distanceKm`). The create endpoint validates a strict schema, so sending the
 * whole `Job` rejected the request with "Unrecognized keys".
 */
function toTrackedJobPayload(job: Job): Job {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    contractType: job.contractType,
    contractTypeRaw: job.contractTypeRaw,
    publicationDate: job.publicationDate,
    url: job.url,
    description: job.description,
    source: job.source,
    pdfUrl: job.pdfUrl,
  };
}

export function createApplication(payload: {
  job: Job;
  appliedAt?: string;
  status?: string;
  notes?: string;
  proofs?: string;
  interviewAt?: string;
  interviewDetails?: string;
}) {
  return post<{ application?: JobApplication }>("/api/applications", {
    ...payload,
    job: toTrackedJobPayload(payload.job),
  });
}

export function patchApplication(jobId: string, patch: JobApplicationPatch) {
  return patchRequest<{ application?: JobApplication }>(
    `/api/applications/${encodeURIComponent(jobId)}`,
    { patch },
  );
}

export function deleteApplication(jobId: string) {
  return del<Record<string, never>>(`/api/applications/${encodeURIComponent(jobId)}`);
}
