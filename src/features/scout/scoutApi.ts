import { get, post, del } from "@/lib/api/client";
import { ScoutJobCreateInput, ScoutJob, ScoutResult, SharedCompany } from "./scoutSchemas";

export async function createScoutJob(
  input: ScoutJobCreateInput
): Promise<{ jobId: number; reused?: boolean }> {
  const { data } = await post<{ jobId: number; reused?: boolean }>("/api/scout/jobs", input);
  return data;
}

export async function listScoutJobs(): Promise<{ jobs: ScoutJob[] }> {
  const { data } = await get<{ jobs: ScoutJob[] }>("/api/scout/jobs");
  return data;
}

export async function getScoutJob(jobId: number): Promise<{ job: ScoutJob; results: ScoutResult[] }> {
  const { data } = await get<{ job: ScoutJob; results: ScoutResult[] }>(`/api/scout/jobs/${jobId}`);
  return data;
}

export async function deleteScoutJob(jobId: number): Promise<void> {
  await del(`/api/scout/jobs/${jobId}`);
}

export function openScoutStream(jobId: number): EventSource {
  return new EventSource(`/api/scout/jobs/${jobId}/stream`);
}
export async function scrapeCompanyEmails(companyId: number): Promise<{ emails: string[] }> {
  const { data } = await post<{ emails: string[] }>(
    `/api/scout/companies/${companyId}/scrape`,
    {}
  );
  return data;
}
export async function listSharedCompanies(query = ""): Promise<{ companies: SharedCompany[] }> {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  const { data } = await get<{ companies: SharedCompany[] }>(`/api/scout/companies${suffix}`);
  return data;
}
export async function refreshSharedCompany(companyId: number): Promise<{ refreshed: boolean }> {
  const { data } = await post<{ refreshed: boolean }>(
    `/api/scout/companies/${companyId}/refresh`,
    {}
  );
  return data;
}