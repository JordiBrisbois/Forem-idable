import { getScoutUserAgent } from "@/lib/server/httpUserAgent";

export interface PlaceResult {
  name: string;
  full: string;
  lat: string;
  lon: string;
  provider: "nominatim" | "photon";
}

export interface GeocodeProvider {
  id: PlaceResult["provider"];
  search(query: string, limit: number, signal?: AbortSignal): Promise<PlaceResult[]>;
}

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_MIN_INTERVAL_MS = 1100;

let lastNominatimCall = 0;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Nominatim public instance: max ~1 req/s and a descriptive User-Agent. */
export const nominatimProvider: GeocodeProvider = {
  id: "nominatim",
  async search(query, limit, signal) {
    const wait = NOMINATIM_MIN_INTERVAL_MS - (Date.now() - lastNominatimCall);
    if (wait > 0) await sleep(wait);
    lastNominatimCall = Date.now();

    const url = new URL(NOMINATIM_URL);
    url.searchParams.set("q", query);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("countrycodes", "be");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("accept-language", "fr");

    const response = await fetch(url, {
      headers: {
        "User-Agent": getScoutUserAgent(),
        "Accept-Language": "fr",
      },
      signal,
    });
    if (!response.ok) return [];

    const data = (await response.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
      };
    }>;

    return data.map((item) => ({
      name:
        item.address?.city ??
        item.address?.town ??
        item.address?.village ??
        item.address?.municipality ??
        item.display_name.split(",")[0]?.trim() ??
        item.display_name,
      full: item.display_name,
      lat: item.lat,
      lon: item.lon,
      provider: "nominatim" as const,
    }));
  },
};

const PHOTON_URL = "https://photon.komoot.io/api/";

/**
 * Photon public demo instance, no API key. It is a fallback, not the primary
 * provider: the public instance is a fair-use demo and may be slow.
 */
export const photonProvider: GeocodeProvider = {
  id: "photon",
  async search(query, limit, signal) {
    const url = new URL(PHOTON_URL);
    url.searchParams.set("q", query);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("lang", "fr");

    const response = await fetch(url, { signal });
    if (!response.ok) return [];

    const data = (await response.json()) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: {
          name?: string;
          city?: string;
          countrycode?: string;
          state?: string;
          country?: string;
        };
      }>;
    };

    return (data.features ?? [])
      .filter((feature) => feature.properties?.countrycode?.toUpperCase() === "BE")
      .map((feature) => {
        const properties = feature.properties ?? {};
        const [lon, lat] = feature.geometry?.coordinates ?? [0, 0];
        const name = properties.city ?? properties.name ?? query;
        return {
          name,
          full: [properties.name, properties.city, properties.state, properties.country]
            .filter(Boolean)
            .join(", "),
          lat: String(lat),
          lon: String(lon),
          provider: "photon" as const,
        };
      })
      .filter((place) => Number.isFinite(Number(place.lat)) && Number(place.lon) !== 0);
  },
};
