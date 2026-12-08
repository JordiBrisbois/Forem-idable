"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { CoachUserFilter } from "@/features/coach/types";
import { useCoachDashboardDerivedState } from "@/features/coach/useCoachDashboardDerivedState";
import { useCoachDashboardData } from "@/features/coach/useCoachDashboardData";
import { useCoachDashboardDialogs } from "@/features/coach/useCoachDashboardDialogs";
import { useCoachApplicationActions } from "@/features/coach/useCoachApplicationActions";
import { useCoachAdminActions } from "@/features/coach/useCoachAdminActions";
import { useCoachGroupActions } from "@/features/coach/useCoachGroupActions";
import { useCoachUtilities } from "@/features/coach/useCoachUtilities";
import { useCoachStageTabs } from "@/features/coach/useCoachStageTabs";

export function useCoachDashboard() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [search, setSearch] = useState("");
  const [userFilter, setUserFilter] = useState<CoachUserFilter>("all");
  const { stageFilter, setStageFilter } = useCoachStageTabs();

  const dialogs = useCoachDashboardDialogs();
  const data = useCoachDashboardData({ user, isAuthLoading });

  const coachApplicationActions = useCoachApplicationActions({
    applyApplicationUpdate: data.applyApplicationUpdate,
    loadDashboard: data.loadDashboard,
    removeApplicationLocally: data.removeApplicationLocally,
    setFeedback: data.setFeedback,
    onImportComplete: () => {
      dialogs.setImportTargetUserId(null);
    },
  });

  const coachGroupActions = useCoachGroupActions({
    user,
    dashboard: data.dashboard,
    groupName: dialogs.groupName,
    addCoachLocally: data.addCoachLocally,
    addGroupLocally: data.addGroupLocally,
    addMembershipLocally: data.addMembershipLocally,
    loadDashboard: data.loadDashboard,
    removeCoachLocally: data.removeCoachLocally,
    removeGroupLocally: data.removeGroupLocally,
    removeMembershipLocally: data.removeMembershipLocally,
    replaceGroupIdLocally: data.replaceGroupIdLocally,
    setCoachPickerGroupId: dialogs.setCoachPickerGroupId,
    setDashboard: data.setDashboard,
    setEditGroupTarget: dialogs.setEditGroupTarget,
    setFeedback: data.setFeedback,
    setGroupManagerLocally: data.setGroupManagerLocally,
    setGroupName: dialogs.setGroupName,
    setIsCreateGroupOpen: dialogs.setIsCreateGroupOpen,
    setManagerPickerGroupId: dialogs.setManagerPickerGroupId,
    setMemberPickerGroupId: dialogs.setMemberPickerGroupId,
    setUndoAction: dialogs.setUndoAction,
    setIsDeletingGroup: dialogs.setIsDeletingGroup,
    updateGroupLocally: data.updateGroupLocally,
  });

  const derived = useCoachDashboardDerivedState({
    dashboard: data.dashboard,
    user,
    selectedUserId: dialogs.selectedUserId,
    memberPickerGroupId: dialogs.memberPickerGroupId,
    coachPickerGroupId: dialogs.coachPickerGroupId,
    managerPickerGroupId: dialogs.managerPickerGroupId,
    importTargetUserId: dialogs.importTargetUserId,
    search,
    userFilter,
    stageFilter,
  });

  const coachAdminActions = useCoachAdminActions({
    user,
    selectedUser: derived.selectedUser,
    selectedUserId: dialogs.selectedUserId,
    apiKeysTarget: dialogs.apiKeysTarget,
    revokeApiKeyTarget: dialogs.revokeApiKeyTarget,
    deleteUserTarget: dialogs.deleteUserTarget,
    loadDashboard: data.loadDashboard,
    setApiKeysFeedback: dialogs.setApiKeysFeedback,
    setApiKeysTarget: dialogs.setApiKeysTarget,
    setDeleteUserTarget: dialogs.setDeleteUserTarget,
    setFeedback: data.setFeedback,
    setIsApiKeysLoading: dialogs.setIsApiKeysLoading,
    setIsDeletingUser: dialogs.setIsDeletingUser,
    setManagedApiKeys: dialogs.setManagedApiKeys,
    setRevokeApiKeyTarget: dialogs.setRevokeApiKeyTarget,
    setSelectedUserId: dialogs.setSelectedUserId,
    setUndoAction: dialogs.setUndoAction,
    updateManagedUserLocally: data.updateManagedUserLocally,
  });

  const coachUtilities = useCoachUtilities({
    calendarRegenerationTarget: dialogs.calendarRegenerationTarget,
    selectedUser: derived.selectedUser,
    setCalendarRegenerationTarget: dialogs.setCalendarRegenerationTarget,
    setFeedback: data.setFeedback,
  });

  const undoLastAction = async () => {
    if (!dialogs.undoAction) return;

    if (dialogs.undoAction.type === "remove-membership") {
      await coachGroupActions.restoreMembership(dialogs.undoAction);
    }
  };

  return {
    user,
    isAuthLoading,
    dashboard: data.dashboard,
    isLoading: data.isLoading,
    feedback: data.feedback,
    setFeedback: data.setFeedback,
    undoAction: dialogs.undoAction,
    groupName: dialogs.groupName,
    setGroupName: dialogs.setGroupName,
    isCreateGroupOpen: dialogs.isCreateGroupOpen,
    setIsCreateGroupOpen: dialogs.setIsCreateGroupOpen,
    editGroupTarget: dialogs.editGroupTarget,
    setEditGroupTarget: dialogs.setEditGroupTarget,
    memberPickerGroupId: dialogs.memberPickerGroupId,
    setMemberPickerGroupId: dialogs.setMemberPickerGroupId,
    coachPickerGroupId: dialogs.coachPickerGroupId,
    setCoachPickerGroupId: dialogs.setCoachPickerGroupId,
    managerPickerGroupId: dialogs.managerPickerGroupId,
    setManagerPickerGroupId: dialogs.setManagerPickerGroupId,
    selectedUserId: dialogs.selectedUserId,
    setSelectedUserId: dialogs.setSelectedUserId,
    removeMembership: dialogs.removeMembership,
    setRemoveMembership: dialogs.setRemoveMembership,
    removeCoach: dialogs.removeCoach,
    setRemoveCoach: dialogs.setRemoveCoach,
    removeGroup: dialogs.removeGroup,
    setRemoveGroup: dialogs.setRemoveGroup,
    apiKeysTarget: dialogs.apiKeysTarget,
    setApiKeysTarget: dialogs.setApiKeysTarget,
    importTargetUser: derived.importTargetUser,
    importTargetUserId: dialogs.importTargetUserId,
    setImportTargetUserId: dialogs.setImportTargetUserId,
    managedApiKeys: dialogs.managedApiKeys,
    apiKeysFeedback: dialogs.apiKeysFeedback,
    isApiKeysLoading: dialogs.isApiKeysLoading,
    isImportingApplications: coachApplicationActions.isImportingApplications,
    revokeApiKeyTarget: dialogs.revokeApiKeyTarget,
    setRevokeApiKeyTarget: dialogs.setRevokeApiKeyTarget,
    deleteUserTarget: dialogs.deleteUserTarget,
    isDeletingUser: dialogs.isDeletingUser,
    setDeleteUserTarget: dialogs.setDeleteUserTarget,
    calendarRegenerationTarget: dialogs.calendarRegenerationTarget,
    setCalendarRegenerationTarget: dialogs.setCalendarRegenerationTarget,
    stageDialogUser: dialogs.stageDialogUser,
    setStageDialogUser: dialogs.setStageDialogUser,
    savingCoachNoteKey: coachApplicationActions.savingCoachNoteKey,
    search,
    setSearch,
    userFilter,
    setUserFilter,
    stageFilter,
    setStageFilter,
    selectedUser: derived.selectedUser,
    canEditSelectedUser: derived.canEditSelectedUser,
    canManageSelectedUserApiKeys: derived.canManageSelectedUserApiKeys,
    memberPickerGroup: derived.memberPickerGroup,
    coachPickerGroup: derived.coachPickerGroup,
    managerPickerGroup: derived.managerPickerGroup,
    assignableUsers: derived.assignableUsers,
    assignableCoaches: derived.assignableCoaches,
    assignableManagers: derived.assignableManagers,
    groupedUsers: derived.groupedUsers,
    recentActivity: derived.recentActivity,
    totalApplications: derived.totalApplications,
    totalInterviews: derived.totalInterviews,
    totalDue: derived.totalDue,
    totalAccepted: derived.totalAccepted,
    totalRejected: derived.totalRejected,
    stageCounts: derived.stageCounts,
    isDeletingGroup: dialogs.isDeletingGroup,
    loadDashboard: data.loadDashboard,
    createGroup: coachGroupActions.createGroup,
    updateGroup: coachGroupActions.updateGroup,
    addMember: coachGroupActions.addMember,
    addCoach: coachGroupActions.addCoach,
    setGroupManager: coachGroupActions.setGroupManager,
    removeMember: coachGroupActions.removeMember,
    removeAssignedCoach: coachGroupActions.removeAssignedCoach,
    deleteGroup: coachGroupActions.deleteGroup,
    archiveGroup: coachGroupActions.archiveGroup,
    updateManagedUser: coachAdminActions.updateManagedUser,
    openManagedUserApiKeys: coachAdminActions.openManagedUserApiKeys,
    revokeManagedApiKey: coachAdminActions.revokeManagedApiKey,
    deleteUser: coachAdminActions.deleteUser,
    updateBeneficiaryStage: data.updateBeneficiaryStage,
    savePrivateCoachNote: coachApplicationActions.savePrivateCoachNote,
    createSharedCoachNote: coachApplicationActions.createSharedCoachNote,
    updateSharedCoachNote: coachApplicationActions.updateSharedCoachNote,
    deleteSharedCoachNote: coachApplicationActions.deleteSharedCoachNote,
    exportUserApplications: coachUtilities.exportUserApplications,
    exportGroupApplications: coachUtilities.exportGroupApplications,
    copyGroupCalendarUrl: coachUtilities.copyGroupCalendarUrl,
    copyAllGroupsCalendarUrl: coachUtilities.copyAllGroupsCalendarUrl,
    regenerateCalendarUrl: coachUtilities.regenerateCalendarUrl,
    undoLastAction,
    importApplicationsForUser: coachApplicationActions.importApplicationsForUser,
    updateManagedApplication: coachApplicationActions.updateManagedApplication,
    deleteManagedApplication: coachApplicationActions.deleteManagedApplication,
  };
}
