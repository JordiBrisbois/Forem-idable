import { db, ensureDatabase } from "@/lib/server/db";
import type { ScoutJobRow } from "@/lib/server/scoutJobView";
import { cloneZoneResults } from "@/lib/server/scoutZones";

export interface ScoutJobInput {
  userId: number;
  query: string;
  lat: string | number;
  lon: string | number;
  radius: number;
  categories: string[];
  scrapeEmails: boolean;
}

export interface ScoutJobProgress {
  status: string;
  total_steps: number;
  completed_steps: number;
  result_count: number;
  error_message: string | null;
}

export interface ScoutResultView {
  id: number;
  name: string;
  type: string;
  email: string | null;
  website: string | null;
  phone: string | null;
  address: string | null;
  lat: string | null;
  lon: string | null;
  town: string | null;
  emailSource: string;
  allEmails: unknown;
  osmId: number | null;
  companyId: number | null;
  shared: boolean;
}

function safeJson(value: unknown) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

export async function getScoutJobCounts(userId: number) {
  await ensureDatabase();
  const [userResult, globalResult] = await Promise.all([
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM scout_jobs WHERE user_id = $1 AND status IN ('queued', 'running')`,
      [userId],
    ),
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM scout_jobs WHERE status IN ('queued', 'running')`,
    ),
  ]);
  return {
    activeForUser: Number(userResult.rows[0]?.count ?? 0),
    activeGlobal: Number(globalResult.rows[0]?.count ?? 0),
  };
}

export async function createReusedScoutJob(
  input: ScoutJobInput & { sourceJobId: number },
): Promise<number> {
  await ensureDatabase();
  const reused = await db.query<{ id: number }>(
    `INSERT INTO scout_jobs (
       user_id, status, query, lat, lon, radius, categories, scrape_emails,
       total_steps, completed_steps, result_count, completed_at
     ) VALUES ($1, 'completed', $2, $3, $4, $5, $6::jsonb, $7, 1, 1, 0, NOW())
     RETURNING id`,
    [
      input.userId,
      input.query,
      input.lat,
      input.lon,
      input.radius,
      JSON.stringify(input.categories),
      input.scrapeEmails,
    ],
  );

  const jobId = Number(reused.rows[0].id);
  const copied = await cloneZoneResults(input.sourceJobId, jobId);
  await db.query(`UPDATE scout_jobs SET result_count = $1 WHERE id = $2`, [copied, jobId]);
  return jobId;
}

export async function createQueuedScoutJob(input: ScoutJobInput): Promise<number> {
  await ensureDatabase();
  const totalSteps = Math.ceil(input.categories.length / 3);
  const result = await db.query<{ id: number }>(
    `INSERT INTO scout_jobs (user_id, status, query, lat, lon, radius, categories, scrape_emails, total_steps)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
     RETURNING id`,
    [
      input.userId,
      "queued",
      input.query,
      input.lat,
      input.lon,
      input.radius,
      JSON.stringify(input.categories),
      input.scrapeEmails,
      totalSteps,
    ],
  );
  return Number(result.rows[0].id);
}

export async function listScoutJobsForUser(userId: number): Promise<ScoutJobRow[]> {
  await ensureDatabase();
  const result = await db.query<ScoutJobRow>(
    `SELECT id, status, query, lat, lon, radius, categories, error_message, total_steps, completed_steps, result_count, scrape_emails, created_at, completed_at
     FROM scout_jobs
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [userId],
  );
  return result.rows;
}

export async function getScoutJobForUser(jobId: number): Promise<{
  job: ScoutJobRow & { user_id: number };
  results: ScoutResultView[];
} | null> {
  await ensureDatabase();
  const jobResult = await db.query<ScoutJobRow & { user_id: number }>(
    `SELECT id, status, query, lat, lon, radius, categories, scrape_emails, total_steps, completed_steps, result_count, error_message, created_at, completed_at, user_id
     FROM scout_jobs
     WHERE id = $1`,
    [jobId],
  );
  const job = jobResult.rows[0];
  if (!job) return null;

  const resultsResult = await db.query<{
    id: number;
    name: string;
    type: string;
    email: string | null;
    website: string | null;
    phone: string | null;
    address: string | null;
    lat: string | null;
    lon: string | null;
    town: string | null;
    email_source: string;
    all_emails: string;
    osm_id: number | null;
    company_id: number | null;
    shared: boolean;
  }>(
    `SELECT id, name, type, email, website, phone, address, lat, lon, town, email_source, all_emails, osm_id, company_id, shared
     FROM scout_results
     WHERE job_id = $1
     ORDER BY name ASC`,
    [jobId],
  );

  return {
    job,
    results: resultsResult.rows.map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      email: row.email,
      website: row.website,
      phone: row.phone,
      address: row.address,
      lat: row.lat,
      lon: row.lon,
      town: row.town,
      emailSource: row.email_source,
      allEmails: safeJson(row.all_emails),
      osmId: row.osm_id,
      companyId: row.company_id,
      shared: row.shared,
    })),
  };
}

export async function getScoutJobOwnerId(jobId: number): Promise<number | null> {
  await ensureDatabase();
  const result = await db.query<{ user_id: number }>(
    `SELECT user_id FROM scout_jobs WHERE id = $1`,
    [jobId],
  );
  const row = result.rows[0];
  return row ? Number(row.user_id) : null;
}

export async function deleteScoutJob(jobId: number): Promise<void> {
  await ensureDatabase();
  await db.query(`DELETE FROM scout_jobs WHERE id = $1`, [jobId]);
}

export async function getScoutJobProgress(jobId: number): Promise<ScoutJobProgress | null> {
  await ensureDatabase();
  const result = await db.query<ScoutJobProgress>(
    `SELECT status, total_steps, completed_steps, result_count, error_message
     FROM scout_jobs WHERE id = $1`,
    [jobId],
  );
  return result.rows[0] ?? null;
}
