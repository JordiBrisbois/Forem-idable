"use client";

import { useCallback, useMemo, useState } from "react";
import { revokeAdminApiKey } from "@/features/admin/adminApi";
import type { useAdminResource } from "@/features/admin/hooks/useAdminResource";
import { AdminApiKeySummary } from "@/types/externalApi";

type ApiKeysState = ReturnType<typeof useAdminResource<AdminApiKeySummary>>;

export function useAdminApiKeysActions(apiKeysState: ApiKeysState) {
  const [revokeTarget, setRevokeTarget] = useState<AdminApiKeySummary | null>(null);
  const [isRevokingApiKey, setIsRevokingApiKey] = useState(false);

  const revokeApiKey = useCallback(async () => {
    if (!revokeTarget) return false;

    setIsRevokingApiKey(true);
    try {
      const { response, data } = await revokeAdminApiKey(revokeTarget.id);

      if (!response.ok) {
        apiKeysState.setFeedback(data.error || "Révocation impossible.");
        return false;
      }

      const revokedAt = new Date().toISOString();
      apiKeysState.setItems((current) =>
        current.map((entry) =>
          entry.id === revokeTarget.id
            ? {
                ...entry,
                revokedAt,
              }
            : entry
        )
      );
      apiKeysState.setFeedback(`Clé API révoquée: ${revokeTarget.name}.`);
      setRevokeTarget(null);
      return true;
    } catch {
      apiKeysState.setFeedback("Révocation impossible.");
      return false;
    } finally {
      setIsRevokingApiKey(false);
    }
  }, [revokeTarget, apiKeysState]);

  const apiKeyStats = useMemo(() => {
    // Display-only counters ("active now", "expiring within 14 days"). Reading
    // the wall clock while rendering is deliberate here: the numbers are
    // recomputed on every render and never feed a decision or a write, so there
    // is nothing to memoise against and nothing that could diverge.
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();

    return {
      total: apiKeysState.items.length,
      active: apiKeysState.items.filter(
        (entry) =>
          !entry.revokedAt &&
          (!entry.expiresAt || new Date(entry.expiresAt).getTime() > now)
      ).length,
      revoked: apiKeysState.items.filter((entry) => Boolean(entry.revokedAt)).length,
      expiringSoon: apiKeysState.items.filter((entry) => {
        if (entry.revokedAt || !entry.expiresAt) return false;
        const expiresAt = new Date(entry.expiresAt).getTime();
        const fourteenDays = 14 * 24 * 60 * 60 * 1000;
        return expiresAt > now && expiresAt - now <= fourteenDays;
      }).length,
    };
  }, [apiKeysState.items]);

  return {
    revokeTarget,
    setRevokeTarget,
    isRevokingApiKey,
    revokeApiKey,
    apiKeyStats,
  };
}
