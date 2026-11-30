import { db, ensureDatabase } from "@/lib/server/db";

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
  const raw = website.trim().toLowerCase().replace(/^https?:\/\//, "");
  const host = raw.split("/")[0]?.replace(/^www\./, "");
  return host || null;
}

async function findCompanyId(input: ScoutCompanyInput): Promise<number | null> {
  if (input.osmId) {
    const byOsm = await db.query<{ id: number }>(
      `SELECT id FROM scout_companies WHERE osm_id = $1`,
      [input.osmId]
    );
    if (byOsm.rows[0]) return Number(byOsm.rows[0].id);
  }

  const domain = normalizeDomain(input.website);
  if (domain) {
    const byDomain = await db.query<{ id: number }>(
      `SELECT id FROM scout_companies WHERE domain = $1`,
      [domain]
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
      ]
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
        ]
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
      [companyId, email, input.emailSource ?? "", input.scrapedAt ?? null]
    );
  }

  return companyId;
}

export async function linkMissionCompany(jobId: number, companyId: number): Promise<void> {
  await db.query(
    `INSERT INTO scout_mission_companies (job_id, company_id)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [jobId, companyId]
  );
}
/** Adds emails to an existing company without touching its profile fields. */
export async function addCompanyEmails(
  companyId: number,
  emails: string[],
  source: string,
  scrapedAt = new Date()
): Promise<void> {
  await ensureDatabase();

  for (const email of [...new Set(emails.map((value) => value.trim().toLowerCase()))].slice(0, 20)) {
    if (!email) continue;
    await db.query(
      `INSERT INTO scout_company_contacts (company_id, email, source, scraped_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (company_id, email) DO UPDATE SET
         source = EXCLUDED.source,
         scraped_at = EXCLUDED.scraped_at`,
      [companyId, email, source, scrapedAt]
    );
  }
}