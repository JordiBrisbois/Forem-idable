"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/AuthProvider";
import { useApplications } from "@/hooks/useApplications";
import { useApplicationSelection } from "@/features/applications/hooks/useApplicationSelection";
import { useBulkApplicationMutations } from "@/features/applications/hooks/useBulkApplicationMutations";
import { useApplicationDialogs } from "@/features/applications/hooks/useApplicationDialogs";
import { useApplicationDrafts } from "@/features/applications/hooks/useApplicationDrafts";
import { useApplicationsInsights } from "@/features/applications/hooks/useApplicationsInsights";
import { useApplicationsFilters } from "@/features/applications/hooks/useApplicationsFilters";
import { useApplicationsForms } from "@/features/applications/hooks/useApplicationsForms";
import { useApplicationActions } from "@/features/applications/hooks/useApplicationActions";
import { exportApplicationsToCSV } from "@/lib/exportApplicationsCsv";
import { exportInterviewsToICS } from "@/lib/exportApplicationsIcs";

export function useApplicationsPageState() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const {
    applications,
    addManualApplication,
    markAsInProgress: persistInProgress,
    markAsAccepted: persistAccepted,
    markAsRejected: persistRejected,
    markAsFollowUp: persistFollowUp,
    scheduleInterview: persistInterview,
    clearInterview: persistInterviewClear,
    saveNotes,
    saveProofs,
    updateManualApplicationDetails,
    markFollowUpDone: persistFollowUpDone,
    updateFollowUpSettings,
    removeApplication,
    patchApplication,
    isLoaded,
  } = useApplications();
  const dialogs = useApplicationDialogs();
  const drafts = useApplicationDrafts();

  const notifyActionError = useCallback((message: string) => {
    toast.error(message, { description: "Candidatures" });
  }, []);

  const insights = useApplicationsInsights({
    applications,
    userId: user?.id,
  });

  const filters = useApplicationsFilters({
    applications,
    hasUnreadCoachUpdate: insights.hasUnreadCoachUpdate,
  });

  const {
    selectedJobIds,
    setSelectedJobIds,
    toggleSelection,
    clearSelection,
    isAllSelected,
    toggleSelectAll,
    selectedFollowUpCount,
    selectedFollowUpDisabledCount,
  } = useApplicationSelection({
    visibleApplications: filters.filteredApplications,
    allApplications: applications,
  });

  const bulkMutations = useBulkApplicationMutations({
    applications,
    selectedJobIds,
    setSelectedJobIds,
    selectedFollowUpCount,
    selectedFollowUpDisabledCount,
    notifyActionError,
    removeApplication,
    updateFollowUpSettings,
    patchApplication,
    detailsJobId: dialogs.detailsJobId,
    setDetailsJobId: dialogs.closeDetails,
  });

  const forms = useApplicationsForms({
    applications,
    dialogs,
    addManualApplication,
    persistInterview,
    persistInterviewClear,
    notifyActionError,
  });

  const actions = useApplicationActions({
    applications,
    dialogs,
    drafts,
    notifyActionError,
    markCoachUpdateSeen: insights.markCoachUpdateSeen,
    applyStatusMutators: {
      persistInProgress,
      persistAccepted,
      persistRejected,
      persistFollowUp,
      persistInterview,
      persistInterviewClear,
      persistFollowUpDone,
      saveNotes,
      saveProofs,
      removeApplication,
    },
    setInterviewForm: forms.setInterviewForm,
  });

  return {
    user,
    isAuthLoading,
    isLoaded,
    applications,
    filteredApplications: filters.filteredApplications,
    paginatedApplications: filters.paginatedApplications,
    selectedJobIds,
    isAllSelected,
    selectedFollowUpCount,
    selectedFollowUpDisabledCount,
    ...bulkMutations,
    ...dialogs,
    search: filters.search,
    modeFilter: filters.modeFilter,
    currentPage: filters.currentPage,
    manualForm: forms.manualForm,
    interviewForm: forms.interviewForm,
    now: insights.now,
    dueCount: insights.dueCount,
    dueSummary: insights.dueSummary,
    upcomingInterviewCount: insights.upcomingInterviewCount,
    closedCount: insights.closedCount,
    unreadCoachUpdateCount: insights.unreadCoachUpdateCount,
    hasCoachContext: insights.hasCoachContext,
    pageSize: filters.pageSize,
    applicationsPageCount: filters.applicationsPageCount,
    effectiveApplicationsPage: filters.effectiveApplicationsPage,
    selectedApplication: actions.selectedApplication,
    deleteApplication: actions.deleteApplication,
    interviewApplication: forms.interviewApplication,
    currentNotesDraft: actions.currentNotesDraft,
    currentProofsDraft: actions.currentProofsDraft,
    hasUnreadCoachUpdate: insights.hasUnreadCoachUpdate,
    setManualForm: forms.setManualForm,
    setInterviewForm: forms.setInterviewForm,
    setCurrentPage: filters.setCurrentPage,
    setNotesDraft: drafts.setNotesDraft,
    setProofsDraft: drafts.setProofsDraft,
    handleSearchChange: filters.handleSearchChange,
    handleModeFilterChange: filters.handleModeFilterChange,
    resetFilters: filters.resetFilters,
    openDetails: actions.openDetails,
    applyStatus: actions.applyStatus,
    toggleSelection,
    toggleSelectAll,
    clearSelection,
    submitManualForm: forms.submitManualForm,
    openInterviewModal: forms.openInterviewModal,
    submitInterview: forms.submitInterview,
    removeInterview: forms.removeInterview,
    saveSelectedNotes: actions.saveSelectedNotes,
    saveSelectedProofs: actions.saveSelectedProofs,
    confirmDelete: actions.confirmDelete,
    resetManualForm: forms.resetManualForm,
    resetInterviewDialog: forms.resetInterviewDialog,
    markFollowUpDone: actions.markFollowUpDone,
    updateManualApplicationDetails,
    updateFollowUpSettings,
    exportApplications: () => exportApplicationsToCSV(filters.filteredApplications),
    exportCalendar: () => exportInterviewsToICS(filters.filteredApplications),
  };
}
