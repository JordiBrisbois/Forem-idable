"use client";

import { useAdminDashboard } from "@/features/admin/useAdminDashboard";
import { useAdminResources } from "@/features/admin/hooks/useAdminResources";
import { useAdminApiKeysActions } from "@/features/admin/hooks/useAdminApiKeysActions";
import { useAdminFeaturedSearchActions } from "@/features/admin/hooks/useAdminFeaturedSearchActions";
import { useAdminComplianceActions } from "@/features/admin/hooks/useAdminComplianceActions";

export function useAdminPageState() {
  const admin = useAdminDashboard();

  const {
    apiKeysState,
    featuredSearchesState,
    deletionRequestsState,
    legalHoldsState,
    disclosureLogsState,
    auditLogsState,
  } = useAdminResources({
    isAuthorized: admin.isAuthorized,
    isAuthLoading: admin.isAuthLoading,
  });

  const apiKeys = useAdminApiKeysActions(apiKeysState);
  const featuredSearches = useAdminFeaturedSearchActions(featuredSearchesState);
  const compliance = useAdminComplianceActions({
    deletionRequestsState,
    legalHoldsState,
    disclosureLogsState,
  });

  return {
    ...admin,
    apiKeys: apiKeysState.items,
    apiKeysFeedback: apiKeysState.feedback,
    isApiKeysLoading: apiKeysState.isLoading,
    apiKeyStats: apiKeys.apiKeyStats,
    featuredSearches: featuredSearchesState.items,
    featuredSearchesFeedback: featuredSearchesState.feedback,
    isFeaturedSearchesLoading: featuredSearchesState.isLoading,
    isSavingFeaturedSearch: featuredSearches.isSavingFeaturedSearch,
    savingFeaturedSearchId: featuredSearches.savingFeaturedSearchId,
    isDeletingFeaturedSearch: featuredSearches.isDeletingFeaturedSearch,
    deletionRequests: deletionRequestsState.items,
    deletionRequestsFeedback: deletionRequestsState.feedback,
    isDeletionRequestsLoading: deletionRequestsState.isLoading,
    reviewingDeletionRequestId: compliance.reviewingDeletionRequestId,
    legalHolds: legalHoldsState.items,
    legalHoldsFeedback: legalHoldsState.feedback,
    isLegalHoldsLoading: legalHoldsState.isLoading,
    isCreatingLegalHold: compliance.isCreatingLegalHold,
    isReleasingLegalHold: compliance.isReleasingLegalHold,
    disclosureLogs: disclosureLogsState.items,
    disclosureLogsFeedback: disclosureLogsState.feedback,
    isDisclosureLogsLoading: disclosureLogsState.isLoading,
    isCreatingDisclosureLog: compliance.isCreatingDisclosureLog,
    auditLogs: auditLogsState.items,
    auditLogsFeedback: auditLogsState.feedback,
    isAuditLogsLoading: auditLogsState.isLoading,
    revokeTarget: apiKeys.revokeTarget,
    setRevokeTarget: apiKeys.setRevokeTarget,
    isRevokingApiKey: apiKeys.isRevokingApiKey,
    loadApiKeys: apiKeysState.load,
    revokeApiKey: apiKeys.revokeApiKey,
    loadFeaturedSearches: featuredSearchesState.load,
    loadDeletionRequests: deletionRequestsState.load,
    loadLegalHolds: legalHoldsState.load,
    loadDisclosureLogs: disclosureLogsState.load,
    loadAuditLogs: auditLogsState.load,
    createFeaturedSearch: featuredSearches.createFeaturedSearch,
    updateFeaturedSearch: featuredSearches.updateFeaturedSearch,
    deleteFeaturedSearch: featuredSearches.deleteFeaturedSearch,
    reviewDeletionRequest: compliance.reviewDeletionRequest,
    createLegalHold: compliance.createLegalHold,
    releaseLegalHold: compliance.releaseLegalHold,
    createDisclosureLog: compliance.createDisclosureLog,
  };
}

export type AdminPageState = ReturnType<typeof useAdminPageState>;
