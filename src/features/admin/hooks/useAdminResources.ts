"use client";

import { useEffect } from "react";
import {
  fetchAdminAuditLogs,
  fetchAdminAccountDeletionRequests,
  fetchAdminDisclosureLogs,
  fetchAdminFeaturedSearches,
  fetchAdminLegalHolds,
  fetchAdminApiKeys,
} from "@/features/admin/adminApi";
import { useAdminResource } from "@/features/admin/hooks/useAdminResource";
import { FeaturedSearch } from "@/types/featuredSearch";
import { AdminApiKeySummary } from "@/types/externalApi";
import type {
  AdminAccountDeletionRequest,
  AdminAuditLog,
  AdminDisclosureLog,
  AdminLegalHold,
} from "@/features/admin/adminApi";

interface UseAdminResourcesOptions {
  isAuthorized: boolean;
  isAuthLoading: boolean;
}

export function useAdminResources({ isAuthorized, isAuthLoading }: UseAdminResourcesOptions) {
  const apiKeysState = useAdminResource<AdminApiKeySummary>({
    isAuthorized,
    fetchFn: fetchAdminApiKeys as () => ReturnType<typeof fetchAdminApiKeys>,
    extract: (data) => data.apiKeys as AdminApiKeySummary[] | undefined,
    errorMessage: "Chargement des clés API impossible.",
  });

  const featuredSearchesState = useAdminResource<FeaturedSearch>({
    isAuthorized,
    fetchFn: fetchAdminFeaturedSearches as () => ReturnType<typeof fetchAdminFeaturedSearches>,
    extract: (data) => data.featuredSearches as FeaturedSearch[] | undefined,
    errorMessage: "Chargement des recherches mises en avant impossible.",
  });

  const deletionRequestsState = useAdminResource<AdminAccountDeletionRequest>({
    isAuthorized,
    fetchFn: fetchAdminAccountDeletionRequests as () => ReturnType<
      typeof fetchAdminAccountDeletionRequests
    >,
    extract: (data) => data.requests as AdminAccountDeletionRequest[] | undefined,
    errorMessage: "Chargement des demandes impossible.",
  });

  const legalHoldsState = useAdminResource<AdminLegalHold>({
    isAuthorized,
    fetchFn: fetchAdminLegalHolds as () => ReturnType<typeof fetchAdminLegalHolds>,
    extract: (data) => data.holds as AdminLegalHold[] | undefined,
    errorMessage: "Chargement des legal holds impossible.",
  });

  const disclosureLogsState = useAdminResource<AdminDisclosureLog>({
    isAuthorized,
    fetchFn: fetchAdminDisclosureLogs as () => ReturnType<typeof fetchAdminDisclosureLogs>,
    extract: (data) => data.logs as AdminDisclosureLog[] | undefined,
    errorMessage: "Chargement des disclosure logs impossible.",
  });

  const auditLogsState = useAdminResource<AdminAuditLog>({
    isAuthorized,
    fetchFn: (async () => fetchAdminAuditLogs(200)) as () => ReturnType<typeof fetchAdminAuditLogs>,
    extract: (data) => data.logs as AdminAuditLog[] | undefined,
    errorMessage: "Chargement des audit logs impossible.",
  });

  useEffect(() => {
    if (isAuthLoading) return;
    if (!isAuthorized) return;
    void apiKeysState.load();
    void featuredSearchesState.load();
    void deletionRequestsState.load();
    void legalHoldsState.load();
    void disclosureLogsState.load();
    void auditLogsState.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthLoading, isAuthorized]);

  return {
    apiKeysState,
    featuredSearchesState,
    deletionRequestsState,
    legalHoldsState,
    disclosureLogsState,
    auditLogsState,
  };
}
