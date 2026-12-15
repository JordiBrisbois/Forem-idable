"use client";

import { useQuery } from "@tanstack/react-query";
import { get } from "@/lib/api/client";
import { queryKeys } from "@/lib/queryKeys";
import type { Job } from "@/types/job";

/**
 * Similar offers for one offer, cached for the session.
 *
 * The block is an enhancement: a failure returns an empty list and the panel
 * simply renders without it.
 */
export function useSimilarOffers(offerId: string | null, enabled = true) {
  const query = useQuery<Job[]>({
    queryKey: offerId ? queryKeys.offers.similar(offerId) : queryKeys.offers.similarAll,
    queryFn: async ({ signal }) => {
      const { data } = await get<{ jobs?: Job[] }>(`/api/offers/${offerId}/similar`, {
        signal,
        headers: { Accept: "application/json" },
      });
      return Array.isArray(data.jobs) ? data.jobs : [];
    },
    enabled: Boolean(offerId && enabled),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });

  return {
    jobs: query.data ?? [],
    isLoading: query.isFetching && query.data === undefined,
  };
}
