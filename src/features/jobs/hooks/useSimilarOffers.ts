"use client";

import { useEffect, useState } from "react";
import type { Job } from "@/types/job";

const cache = new Map<string, Job[]>();

/**
 * Similar offers for one offer, fetched once per session.
 *
 * The block is an enhancement: a failure returns an empty list and the panel
 * simply renders without it.
 */
export function useSimilarOffers(offerId: string | null, enabled = true) {
  const [jobs, setJobs] = useState<Job[]>(offerId ? cache.get(offerId) ?? [] : []);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!offerId || !enabled) return;

    let cancelled = false;
    const controller = new AbortController();

    void (async () => {
      const cached = cache.get(offerId);
      if (cached) {
        if (!cancelled) setJobs(cached);
        return;
      }

      setIsLoading(true);

      try {
        const response = await fetch(`/api/offers/${offerId}/similar`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) return;

        const payload = (await response.json()) as { jobs?: Job[] };
        const next = Array.isArray(payload.jobs) ? payload.jobs : [];
        cache.set(offerId, next);
        if (!cancelled) setJobs(next);
      } catch {
        // Optional block: stay empty on failure.
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [enabled, offerId]);

  return { jobs, isLoading };
}

/** Test helper: drop the module cache. */
export function resetSimilarOffersCacheForTests() {
  cache.clear();
}
