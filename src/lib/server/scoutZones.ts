import { db, ensureDatabase } from "@/lib/server/db";

export interface ZoneLookup {
  lat: string;
  lon: string;
  radius: number;
  categories: string[];
  scrapeEmails: boolean;
}

/**
 * Finds a recent completed zone that covers the requested one.
 *
 * The centre tolerance is deliberately small (~1 km) and the cached radius must
 * be at least the requested radius, so a cheaper zone cannot silently answer a
 * larger search. When scraping is requested, only a scraped zone qualifies.
 */
export async function findReusableZone(zone: ZoneLookup): Promise<number | null> {
  await ensureDatabase();

  const result = await db.query<{ job_id: number }>(
    `SELECT job_id
     FROM scout_zones
     WHERE job_id IS NOT NULL
       AND covered_at > NOW() - INTERVAL '7 days'
       AND radius >= $1
       AND ($5 = false OR scrape_emails = true)
       AND ABS(lat::double precision - $2) <= 0.01
       AND ABS(lon::double precision - $3) <= 0.01
       AND categories @> $4::jsonb
     ORDER BY radius ASC, covered_at DESC
     LIMIT 1`,
    [zone.radius, zone.lat, zone.lon, JSON.stringify(zone.categories), zone.scrapeEmails],
  );

  if (result.rows[0]) return Number(result.rows[0].job_id);

  // Older completed missions have no zone row (before migration 0026); use them
  // as a fallback so reuse works immediately after deployment.
  const legacy = await db.query<{ id: number }>(
    `SELECT id
     FROM scout_jobs
     WHERE status = 'completed'
       AND COALESCE(completed_at, created_at) > NOW() - INTERVAL '7 days'
       AND radius >= $1
       AND ($5 = false OR scrape_emails = true)
       AND ABS(lat::double precision - $2) <= 0.02
       AND ABS(lon::double precision - $3) <= 0.02
       AND categories @> $4::jsonb
     ORDER BY radius ASC, COALESCE(completed_at, created_at) DESC
     LIMIT 1`,
    [zone.radius, zone.lat, zone.lon, JSON.stringify(zone.categories), zone.scrapeEmails],
  );

  return legacy.rows[0] ? Number(legacy.rows[0].id) : null;
}

export async function recordCoveredZone(zone: ZoneLookup & { jobId: number }): Promise<void> {
  await ensureDatabase();

  await db.query(
    `INSERT INTO scout_zones (lat, lon, radius, categories, scrape_emails, job_id)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
    [
      zone.lat,
      zone.lon,
      zone.radius,
      JSON.stringify(zone.categories),
      zone.scrapeEmails,
      zone.jobId,
    ],
  );
}

/** Copies a covered zone's companies/results into a fresh mission. */
export async function cloneZoneResults(sourceJobId: number, targetJobId: number): Promise<number> {
  await ensureDatabase();

  const copied = await db.query<{ count: string }>(
    `WITH inserted AS (
       INSERT INTO scout_results (
         job_id, name, type, email, website, phone, address, lat, lon, town,
         email_source, all_emails, osm_id, company_id, shared
       )
       SELECT
         $2, name, type, email, website, phone, address, lat, lon, town,
         email_source, all_emails, osm_id, company_id, true
       FROM scout_results
       WHERE job_id = $1
       RETURNING 1
     )
     SELECT COUNT(*)::text AS count FROM inserted`,
    [sourceJobId, targetJobId],
  );

  await db.query(
    `INSERT INTO scout_mission_companies (job_id, company_id)
     SELECT $2, company_id FROM scout_mission_companies WHERE job_id = $1
     ON CONFLICT DO NOTHING`,
    [sourceJobId, targetJobId],
  );

  return Number(copied.rows[0]?.count ?? 0);
}
