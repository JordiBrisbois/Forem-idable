"use client";

import { useEffect, useState } from "react";
import { get } from "@/lib/api/client";
import { STORAGE_KEYS } from "@/lib/storageKeys";

export interface MirrorStatusResponse {
  offers: number;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  ageMinutes: number | null;
  stale: boolean;
  newOffers: number | null;
}

/**
 * Reads the mirror freshness and the number of offers published since the
 * visitor's previous visit. The previous visit timestamp is stored locally, so
 * nothing about the visitor is sent to the server.
 */
export function useMirrorStatus() {
  const [status, setStatus] = useState<MirrorStatusResponse | null>(null);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();

    let since: string | null = null;
    try {
      since = window.localStorage.getItem(STORAGE_KEYS.lastOffersVisit);
      window.localStorage.setItem(STORAGE_KEYS.lastOffersVisit, new Date().toISOString());
    } catch {
      // Storage disabled: we simply do not show the "new offers" count.
    }

    const url = since
      ? `/api/offers/status?since=${encodeURIComponent(since)}`
      : "/api/offers/status";

    void get<MirrorStatusResponse>(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (mounted) setStatus(data);
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
      controller.abort();
    };
  }, []);

  return status;
}

/** Human label for an age in minutes ("il y a 3 h"). */
export function formatFreshness(ageMinutes: number | null): string {
  if (ageMinutes === null) return "date inconnue";
  if (ageMinutes < 1) return "à l'instant";
  if (ageMinutes < 60) return `il y a ${ageMinutes} min`;

  const hours = Math.round(ageMinutes / 60);
  if (hours < 48) return `il y a ${hours} h`;

  return `il y a ${Math.round(hours / 24)} j`;
}
