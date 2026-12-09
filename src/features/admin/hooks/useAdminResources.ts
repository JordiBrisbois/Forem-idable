"use client";

import {
  fetchAdminAuditLogs,
  fetchAdminAccountDeletionRequests,
  fetchAdminDisclosureLogs,
  fetchAdminFeaturedSearches,
  fetchAdminLegalHolds,
  fetchAdminApiKeys,
} from "@/features/admin/adminApi";
import { useAdminResource } from "@/features/admin/hooks/useAdminResource";
import { queryKeys } from "@/lib/queryKeys";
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
}

export function useAdminResources({ isAuthorized }: UseAdminResourcesOptions) {
  const apiKeysState = useAdminResource<AdminApiKeySummary>({
    isAuthorized,
    queryKey: queryKeys.admin.apiKeys,
    fetchFn: fetchAdminApiKeys as () => ReturnType<typeof fetchAdminApiKeys>,
    extract: (data) => data.apiKeys as AdminApiKeySummary[] | undefined,
    errorMessage: "Chargement des clés API impossible.",
  });

  const featuredSearchesState = useAdminResource<FeaturedSearch>({
    isAuthorized,
    queryKey: queryKeys.admin.featuredSearches,
    fetchFn: fetchAdminFeaturedSearches as () => ReturnType<typeof fetchAdminFeaturedSearches>,
    extract: (data) => data.featuredSearches as FeaturedSearch[] | undefined,
    errorMessage: "Chargement des recherches mises en avant impossible.",
  });

  const deletionRequestsState = useAdminResource<AdminAccountDeletionRequest>({
    isAuthorized,
    queryKey: queryKeys.admin.deletionRequests,
    fetchFn: fetchAdminAccountDeletionRequests as () => ReturnType<
      typeof fetchAdminAccountDeletionRequests
    >,
    extract: (data) => data.requests as AdminAccountDeletionRequest[] | undefined,
    errorMessage: "Chargement des demandes impossible.",
  });

  const legalHoldsState = useAdminResource<AdminLegalHold>({
    isAuthorized,
    queryKey: queryKeys.admin.legalHolds,
    fetchFn: fetchAdminLegalHolds as () => ReturnType<typeof fetchAdminLegalHolds>,
    extract: (data) => data.holds as AdminLegalHold[] | undefined,
    errorMessage: "Chargement des legal holds impossible.",
  });

  const disclosureLogsState = useAdminResource<AdminDisclosureLog>({
    isAuthorized,
    queryKey: queryKeys.admin.disclosureLogs,
    fetchFn: fetchAdminDisclosureLogs as () => ReturnType<typeof fetchAdminDisclosureLogs>,
    extract: (data) => data.logs as AdminDisclosureLog[] | undefined,
    errorMessage: "Chargement des disclosure logs impossible.",
  });

  const auditLogsState = useAdminResource<AdminAuditLog>({
    isAuthorized,
    queryKey: queryKeys.admin.auditLogs,
    fetchFn: (async () => fetchAdminAuditLogs(200)) as () => ReturnType<typeof fetchAdminAuditLogs>,
    extract: (data) => data.logs as AdminAuditLog[] | undefined,
    errorMessage: "Chargement des audit logs impossible.",
  });

  return {
    apiKeysState,
    featuredSearchesState,
    deletionRequestsState,
    legalHoldsState,
    disclosureLogsState,
    auditLogsState,
  };
}
