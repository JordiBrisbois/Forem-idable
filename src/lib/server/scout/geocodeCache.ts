import { db, ensureDatabase } from "@/lib/server/db";

export const GEOCODE_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface CachedGeocode {
  displayName: string;
  lat: string;
  lon: string;
  provider: string;
}

function cacheKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function getCachedGeocode(query: string): Promise<CachedGeocode | null> {
  try {
    await ensureDatabase();
    const result = await db.query<{
      display_name: string;
      lat: string;
      lon: string;
      provider: string;
      fetched_at: Date;
    }>(
      `SELECT display_name, lat, lon, provider, fetched_at FROM scout_geocode_cache WHERE query = $1`,
      [cacheKey(query)],
    );

    const row = result.rows[0];
    if (!row) return null;
    if (Date.now() - new Date(row.fetched_at).getTime() > GEOCODE_CACHE_TTL_MS) return null;

    return {
      displayName: row.display_name,
      lat: row.lat,
      lon: row.lon,
      provider: row.provider,
    };
  } catch {
    // Cache is an optimization; a missing table must not break geocoding.
    return null;
  }
}

export async function setCachedGeocode(query: string, value: CachedGeocode): Promise<void> {
  try {
    await ensureDatabase();
    await db.query(
      `INSERT INTO scout_geocode_cache (query, display_name, lat, lon, provider, fetched_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (query) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         lat = EXCLUDED.lat,
         lon = EXCLUDED.lon,
         provider = EXCLUDED.provider,
         fetched_at = NOW()`,
      [cacheKey(query), value.displayName, value.lat, value.lon, value.provider],
    );
  } catch {
    // Non-fatal: geocoding still succeeded.
  }
}
