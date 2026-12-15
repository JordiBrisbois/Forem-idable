"use client";

import { useQuery } from "@tanstack/react-query";
import { get } from "@/lib/api/client";
import { queryKeys } from "@/lib/queryKeys";

export interface OfferFacetValue {
  value: string;
  count: number;
}

export interface OfferFacets {
  regimes: OfferFacetValue[];
  sectors: OfferFacetValue[];
  languages: OfferFacetValue[];
  experiences: OfferFacetValue[];
  educationLevels: OfferFacetValue[];
  remoteCount: number;
}

const EMPTY: OfferFacets = {
  regimes: [],
  sectors: [],
  languages: [],
  experiences: [],
  educationLevels: [],
  remoteCount: 0,
};
const FACETS_STALE_TIME_MS = 5 * 60 * 1000;

/**
 * Filter values available in the mirror. Fetched once per session (the values
 * only move when the sync runs) and degraded to an empty list on failure: the
 * filters are an enhancement, never a blocker for searching.
 */
export function useOfferFacets() {
  const query = useQuery<OfferFacets>({
    queryKey: queryKeys.offers.facets,
    queryFn: async ({ signal }) => {
      const { data } = await get<OfferFacets>("/api/offers/facets", {
        signal,
        headers: { Accept: "application/json" },
      });
      return data;
    },
    staleTime: FACETS_STALE_TIME_MS,
    gcTime: FACETS_STALE_TIME_MS,
    retry: false,
  });

  return {
    facets: query.data ?? EMPTY,
    isLoading: query.isLoading,
  };
}
