export const STATS_REGIONS = ["Wallonie", "Flandre", "Bruxelles-Capitale"] as const;

export interface OfferStatsFilters {
  /** Contract labels to include, or to exclude when `excludeContracts`. */
  contracts: string[];
  excludeContracts: boolean;
  region: string | null;
}

export const EMPTY_STATS_FILTERS: OfferStatsFilters = {
  contracts: [],
  excludeContracts: false,
  region: null,
};

type ParamsLike = { get: (key: string) => string | null };

/** URL contract of the statistics filters: `contrat=A,B`, `mode=exclude`, `region=Wallonie`. */
export function parseStatsFilters(params: ParamsLike): OfferStatsFilters {
  const rawContracts = params.get("contrat");

  const contracts = (rawContracts ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .slice(0, 12);

  const rawRegion = params.get("region");
  const region = STATS_REGIONS.includes(rawRegion as (typeof STATS_REGIONS)[number])
    ? rawRegion
    : null;

  return {
    contracts,
    excludeContracts: params.get("mode") === "exclude",
    region,
  };
}

export function hasStatsFilters(filters: OfferStatsFilters): boolean {
  return filters.contracts.length > 0 || filters.region !== null;
}

/** Stable cache key: order of the selected contracts must not matter. */
export function statsFiltersKey(filters: OfferStatsFilters): string {
  if (!hasStatsFilters(filters)) return "all";

  return JSON.stringify({
    contracts: [...filters.contracts].sort(),
    exclude: filters.excludeContracts,
    region: filters.region,
  });
}

/** Keeps the other URL parameters when one filter changes. */
export function buildStatsQuery(
  current: URLSearchParams,
  next: OfferStatsFilters
): string {
  const params = new URLSearchParams(current.toString());

  if (next.contracts.length > 0) {
    params.set("contrat", next.contracts.join(","));
  } else {
    params.delete("contrat");
  }

  if (next.contracts.length > 0 && next.excludeContracts) {
    params.set("mode", "exclude");
  } else {
    params.delete("mode");
  }

  if (next.region) {
    params.set("region", next.region);
  } else {
    params.delete("region");
  }

  return params.toString();
}
