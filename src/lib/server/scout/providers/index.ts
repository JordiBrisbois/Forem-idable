import type { GeocodeProvider, PlaceResult } from "./geocoding";
import { nominatimProvider, photonProvider } from "./geocoding";

const PROVIDERS: GeocodeProvider[] = [nominatimProvider, photonProvider];

function timeoutSignal(ms: number): AbortSignal {
  return AbortSignal.timeout(ms);
}

/**
 * Tries providers in order and returns the first non-empty result.
 *
 * Nominatim is primary for address quality and rate-limited to ~1 req/s;
 * Photon is a keyless fallback when Nominatim is unavailable or returns nothing.
 */
export async function geocodeWithProviders(
  query: string,
  limit = 1
): Promise<PlaceResult[]> {
  for (const provider of PROVIDERS) {
    try {
      const results = await provider.search(query, limit, timeoutSignal(6000));
      if (results.length > 0) return results;
    } catch {
      // provider timeout/network error: try the next one
    }
  }
  return [];
}
