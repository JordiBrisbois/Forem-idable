import { getCachedGeocode, setCachedGeocode } from "@/lib/server/scout/geocodeCache";
import { geocodeWithProviders } from "@/lib/server/scout/providers";
import type { PlaceResult } from "@/lib/server/scout/providers/geocoding";

export interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

const SUGGESTION_TTL_MS = 5 * 60 * 1000;
const suggestionCache = new Map<string, { at: number; results: PlaceResult[] }>();

/**
 * Cached city/town geocoding.
 *
 * Primary: Nominatim (rate-limited ~1 req/s, cache 30 days).
 * Fallback: Photon keyless public instance if Nominatim is down or empty.
 */
export async function geocodeTown(query: string): Promise<NominatimResult | null> {
  const cached = await getCachedGeocode(query);
  if (cached) {
    return { lat: cached.lat, lon: cached.lon, display_name: cached.displayName };
  }

  const results = await geocodeWithProviders(query, 1);
  const place = results[0];
  if (!place) return null;

  await setCachedGeocode(query, {
    displayName: place.full || place.name,
    lat: place.lat,
    lon: place.lon,
    provider: place.provider,
  });

  return { lat: place.lat, lon: place.lon, display_name: place.full || place.name };
}

/** Autocomplete suggestions with a short in-process cache. */
export async function searchPlaces(query: string, limit = 6): Promise<PlaceResult[]> {
  const key = query.trim().toLowerCase();
  const cached = suggestionCache.get(key);
  if (cached && Date.now() - cached.at < SUGGESTION_TTL_MS) {
    return cached.results.slice(0, limit);
  }

  const results = await geocodeWithProviders(query, limit);
  suggestionCache.set(key, { at: Date.now(), results });
  if (suggestionCache.size > 200) {
    const oldest = suggestionCache.keys().next().value;
    if (oldest) suggestionCache.delete(oldest);
  }
  return results.slice(0, limit);
}
