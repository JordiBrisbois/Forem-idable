"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { OfferDetails } from "@/types/offerDetails";
import { queryKeys } from "@/lib/queryKeys";
import { offerDetailsService } from "@/services/offers/offerDetailsService";

const DETAILS_STALE_TIME_MS = 10 * 60 * 1000;

type Status = "idle" | "loading" | "success" | "error";

/**
 * Detail of one offer, cached through TanStack Query.
 *
 * The list already renders the summary; this only adds the full text, so the
 * panel never blocks on it: it opens immediately and the detail streams in.
 */
export function useOfferDetails(options: { offerId: string | null; enabled: boolean }) {
  const { offerId, enabled } = options;
  const queryClient = useQueryClient();

  const query = useQuery<OfferDetails | null>({
    queryKey: offerId ? queryKeys.offers.detail(offerId) : queryKeys.offers.detailAll,
    queryFn: ({ signal }) => offerDetailsService.getByOfferId(offerId!, { signal }),
    enabled: Boolean(offerId && enabled),
    staleTime: DETAILS_STALE_TIME_MS,
    gcTime: DETAILS_STALE_TIME_MS,
    retry: false,
  });

  const details = query.data ?? null;
  let status: Status = "idle";
  if (offerId && enabled) {
    if (query.isFetching && query.data === undefined) status = "loading";
    else if (details) status = "success";
    else if (query.isError || query.status === "success") status = "error";
  } else if (details) {
    status = "success";
  }
  const error = status === "error" ? "Détails indisponibles pour cette offre." : null;

  /** Warms the cache from a row hover/focus, without changing any state. */
  const prefetch = useCallback(
    (id: string | null | undefined) => {
      if (!id) return;
      if (queryClient.getQueryData(queryKeys.offers.detail(id))) return;
      void queryClient.prefetchQuery({
        queryKey: queryKeys.offers.detail(id),
        queryFn: ({ signal }) => offerDetailsService.getByOfferId(id, { signal }),
        staleTime: DETAILS_STALE_TIME_MS,
      });
    },
    [queryClient],
  );

  return { details, status, error, prefetch };
}
