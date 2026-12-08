import type { LocationEntry } from "@/types/location";

/**
 * Thin HTTP client for the reference locations served by `/api/locations`.
 *
 * The server owns the hierarchy and its caching (Forem nomenclature, then ODWB
 * fallback); this module only reads it. It deliberately keeps no client-side
 * copy of the data so there is a single source of truth.
 */
const PAGE_LIMIT = 200;
const MAX_PAGES = 5;

export async function fetchLocations(signal?: AbortSignal): Promise<LocationEntry[]> {
  const entries: LocationEntry[] = [];
  let offset = 0;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await fetch(`/api/locations?limit=${PAGE_LIMIT}&offset=${offset}`, {
      signal,
    });
    if (!response.ok) {
      throw new Error(`Locations request failed with status ${response.status}`);
    }

    const payload = (await response.json().catch(() => ({}))) as {
      entries?: LocationEntry[];
      total?: number;
    };
    const batch = Array.isArray(payload.entries) ? payload.entries : [];
    if (batch.length === 0) break;

    entries.push(...batch);
    offset += batch.length;

    const total = typeof payload.total === "number" ? payload.total : entries.length;
    if (offset >= total) break;
  }

  return entries;
}
