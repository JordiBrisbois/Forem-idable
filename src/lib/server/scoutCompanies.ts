import { db, ensureDatabase } from "@/lib/server/db";
import { isCompanyStale } from "@/lib/server/scout/freshness";

export interface ScoutCompanyInput {
  osmId: number | null;
  name: string;
  type?: string;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  lat?: string | null;
  lon?: string | null;
  town?: string | null;
  emails?: string[];
  emailSource?: string;
  scrapedAt?: Date | null;
}

export function normalizeDomain(website: string | null | undefined): string | null {
  if (!website) return null;
  const raw = website
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "");
  const host = raw.split("/")[0]?.replace(/^www\./, "");
  return host || null;
}

async function findCompanyId(input: ScoutCompanyInput): Promise<number | null> {
  if (input.osmId) {
    const byOsm = await db.query<{ id: number }>(
      `SELECT id FROM scout_companies WHERE osm_id = $1`,
      [input.osmId],
    );
    if (byOsm.rows[0]) return Number(byOsm.rows[0].id);
  }

  const domain = normalizeDomain(input.website);
  if (domain) {
    const byDomain = await db.query<{ id: number }>(
      `SELECT id FROM scout_companies WHERE domain = $1`,
      [domain],
    );
    if (byDomain.rows[0]) return Number(byDomain.rows[0].id);
  }

  return null;
}

/**
 * Upserts the global company and its known emails.
 *
 * Companies are intentionally user-independent: the same OSM business (or the
 * same website domain) discovered by two users is one row and one contact set.
 */
export async function upsertScoutCompany(input: ScoutCompanyInput): Promise<number> {
  await ensureDatabase();

  const domain = normalizeDomain(input.website);
  let companyId: number | null = null;

  if (input.osmId) {
    const result = await db.query<{ id: number }>(
      `INSERT INTO scout_companies (
         osm_id, domain, name, type, website, phone, address, lat, lon, town,
         first_seen_at, last_seen_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW(), NOW())
       ON CONFLICT (osm_id) DO UPDATE SET
         domain = COALESCE(EXCLUDED.domain, scout_companies.domain),
         name = EXCLUDED.name,
         type = EXCLUDED.type,
         website = EXCLUDED.website,
         phone = COALESCE(EXCLUDED.phone, scout_companies.phone),
         address = COALESCE(EXCLUDED.address, scout_companies.address),
         lat = COALESCE(EXCLUDED.lat, scout_companies.lat),
         lon = COALESCE(EXCLUDED.lon, scout_companies.lon),
         town = COALESCE(EXCLUDED.town, scout_companies.town),
         last_seen_at = NOW(),
         updated_at = NOW()
       RETURNING id`,
      [
        input.osmId,
        domain,
        input.name,
        input.type ?? "?",
        input.website ?? null,
        input.phone ?? null,
        input.address ?? null,
        input.lat ?? null,
        input.lon ?? null,
        input.town ?? null,
      ],
    );
    companyId = Number(result.rows[0].id);
  } else {
    companyId = await findCompanyId(input);
    if (!companyId) {
      const result = await db.query<{ id: number }>(
        `INSERT INTO scout_companies (domain, name, type, website, phone, address, lat, lon, town)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          domain,
          input.name,
          input.type ?? "?",
          input.website ?? null,
          input.phone ?? null,
          input.address ?? null,
          input.lat ?? null,
          input.lon ?? null,
          input.town ?? null,
        ],
      );
      companyId = Number(result.rows[0].id);
    }
  }

  const emails = [...new Set((input.emails ?? []).map((email) => email.trim().toLowerCase()))]
    .filter(Boolean)
    .slice(0, 20);

  for (const email of emails) {
    await db.query(
      `INSERT INTO scout_company_contacts (company_id, email, source, scraped_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (company_id, email) DO UPDATE SET
         source = EXCLUDED.source,
         scraped_at = COALESCE(EXCLUDED.scraped_at, scout_company_contacts.scraped_at)`,
      [companyId, email, input.emailSource ?? "", input.scrapedAt ?? null],
    );
  }

  return companyId;
}

export async function linkMissionCompany(jobId: number, companyId: number): Promise<void> {
  await db.query(
    `INSERT INTO scout_mission_companies (job_id, company_id)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [jobId, companyId],
  );
}
export async function listScoutCompaniesFeed(q: string, limit: number) {
  await ensureDatabase();
  const result = await db.query<{
    id: number;
    name: string;
    type: string;
    address: string | null;
    town: string | null;
    website: string | null;
    last_seen_at: string;
    emails: string[] | null;
    mission_count: string;
    last_contact_at: string | null;
  }>(
    `SELECT
       c.id, c.name, c.type, c.address, c.town, c.website, c.last_seen_at,
       (SELECT array_agg(ct.email ORDER BY ct.email)
        FROM scout_company_contacts ct WHERE ct.company_id = c.id) AS emails,
       (SELECT COUNT(*)::text FROM scout_mission_companies mc WHERE mc.company_id = c.id)
         AS mission_count,
       (SELECT MAX(ct.scraped_at) FROM scout_company_contacts ct WHERE ct.company_id = c.id)
         AS last_contact_at
     FROM scout_companies c
     WHERE ($1 = '' OR c.name ILIKE '%' || $1 || '%' OR c.town ILIKE '%' || $1 || '%')
     ORDER BY c.last_seen_at DESC
     LIMIT $2`,
    [q, limit],
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    type: row.type,
    address: row.address,
    town: row.town,
    website: row.website,
    lastSeenAt: row.last_seen_at,
    emails: row.emails ?? [],
    missionCount: Number(row.mission_count),
    lastContactAt: row.last_contact_at,
    stale: isCompanyStale(row.last_seen_at, row.last_contact_at),
  }));
}

export async function getScoutCompanyOsmId(companyId: number): Promise<number | null> {
  await ensureDatabase();
  const result = await db.query<{ osm_id: number | null }>(
    `SELECT osm_id FROM scout_companies WHERE id = $1`,
    [companyId],
  );
  const osmId = result.rows[0]?.osm_id;
  return osmId === undefined || osmId === null ? null : Number(osmId);
}

export async function getScoutCompanyWebsite(
  companyId: number,
): Promise<{ exists: boolean; website: string | null }> {
  await ensureDatabase();
  const result = await db.query<{ website: string | null }>(
    `SELECT website FROM scout_companies WHERE id = $1`,
    [companyId],
  );
  const row = result.rows[0];
  return row ? { exists: true, website: row.website } : { exists: false, website: null };
}

export async function updateScoutResultsEmailsFromScrape(
  companyId: number,
  emails: string[],
): Promise<void> {
  await ensureDatabase();
  await db.query(
    `UPDATE scout_results
     SET email = $1, email_source = 'scrape', all_emails = $2::jsonb
     WHERE company_id = $3 AND (email IS NULL OR email = '')`,
    [emails[0], JSON.stringify(emails), companyId],
  );
}

/** Adds emails to an existing company without touching its profile fields. */
export async function addCompanyEmails(
  companyId: number,
  emails: string[],
  source: string,
  scrapedAt = new Date(),
): Promise<void> {
  await ensureDatabase();

  for (const email of [...new Set(emails.map((value) => value.trim().toLowerCase()))].slice(
    0,
    20,
  )) {
    if (!email) continue;
    await db.query(
      `INSERT INTO scout_company_contacts (company_id, email, source, scraped_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (company_id, email) DO UPDATE SET
         source = EXCLUDED.source,
         scraped_at = EXCLUDED.scraped_at`,
      [companyId, email, source, scrapedAt],
    );
  }
}
