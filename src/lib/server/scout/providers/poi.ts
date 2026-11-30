import { queryOverpass, type OverpassElement } from "@/lib/server/scoutOverpass";

export interface PoiProvider {
  id: string;
  search(query: string, signal?: AbortSignal): Promise<OverpassElement[]>;
}

/** Current POI provider: Overpass, with mirror failover handled by queryOverpass. */
export const overpassPoiProvider: PoiProvider = {
  id: "overpass",
  search: (query, signal) => queryOverpass(query, signal),
};

const POI_PROVIDERS: PoiProvider[] = [overpassPoiProvider];

/**
 * Provider boundary for POI discovery.
 *
 * A bulk dataset (Foursquare OS Places, Overture) would implement this
 * interface through an import/index adapter, without changing the worker.
 */
export async function searchPois(
  query: string,
  signal?: AbortSignal
): Promise<OverpassElement[]> {
  for (const provider of POI_PROVIDERS) {
    const results = await provider.search(query, signal);
    if (results.length > 0) return results;
  }
  return [];
}
