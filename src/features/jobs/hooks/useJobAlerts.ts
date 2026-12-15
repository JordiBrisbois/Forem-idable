"use client";

import { useCallback, useEffect, useState } from "react";
import { del, get, patch, post } from "@/lib/api/client";
import type { SearchQuery, SearchFilters } from "@/types/search";

export interface JobAlertSummary {
  id: number;
  name: string;
  keywords: string[];
  booleanMode: "AND" | "OR";
  goal: "job" | "internship";
  contractTypes: string[];
  regimes: string[];
  sectors: string[];
  languages: string[];
  frequency: string;
  isActive: boolean;
  createdAt: string;
  lastSentAt: string | null;
}

export interface JobAlertDraft {
  query: SearchQuery;
  filters: SearchFilters;
  name?: string;
}

type CreateResult = { ok: true } | { ok: false; error: string };

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Saved searches for the signed-in user.
 *
 * Loaded as soon as the user is known so the results bar can show
 * "Alertes (2)" instead of a button that gives no clue the alerts already exist.
 */
export function useJobAlerts({ enabled }: { enabled: boolean }) {
  const [alerts, setAlerts] = useState<JobAlertSummary[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) {
      setAlerts(null);
      return;
    }

    setIsLoading(true);
    try {
      const { data } = await get<{ alerts?: JobAlertSummary[] }>("/api/alerts", {
        headers: { Accept: "application/json" },
      });
      setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
    } catch {
      setAlerts(null);
    } finally {
      setIsLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void (async () => {
      await refresh();
    })();
  }, [refresh]);

  const create = useCallback(
    async (draft: JobAlertDraft): Promise<CreateResult> => {
      const { query, filters } = draft;

      try {
        await post("/api/alerts", {
          name: draft.name?.trim() || undefined,
          keywords: query.keywords,
          locations: query.locations,
          booleanMode: query.booleanMode,
          goal: query.goal,
          contractTypes: query.contractTypes ?? [],
          regimes: filters.regimes,
          sectors: filters.sectors,
          languages: filters.languages,
          consent: true,
        });

        await refresh();
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error: errorMessage(error, "Création impossible pour le moment."),
        };
      }
    },
    [refresh],
  );

  const setActive = useCallback(
    async (alertId: number, isActive: boolean): Promise<boolean> => {
      try {
        await patch(`/api/alerts/${alertId}`, { isActive });
        await refresh();
        return true;
      } catch {
        return false;
      }
    },
    [refresh],
  );

  const removeAll = useCallback(async (): Promise<boolean> => {
    try {
      await del("/api/alerts");
      await refresh();
      return true;
    } catch {
      return false;
    }
  }, [refresh]);

  const remove = useCallback(
    async (alertId: number): Promise<boolean> => {
      setDeletingId(alertId);
      try {
        await del(`/api/alerts/${alertId}`);
        await refresh();
        return true;
      } catch {
        return false;
      } finally {
        setDeletingId(null);
      }
    },
    [refresh],
  );

  return {
    alerts,
    count: alerts?.length ?? 0,
    isLoading,
    deletingId,
    create,
    remove,
    removeAll,
    setActive,
    refresh,
  };
}
