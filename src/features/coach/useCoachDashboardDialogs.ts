"use client";

import { useState } from "react";
import { ApiKeySummary } from "@/types/externalApi";
import { CoachUserSummary } from "@/types/coach";
import {
  CoachApiKeysTarget,
  CoachCalendarRegenerationTarget,
  CoachDeleteUserTarget,
  CoachEditGroupTarget,
  CoachRemoveCoachTarget,
  CoachRemoveGroupTarget,
  CoachRemoveMembershipTarget,
  CoachRevokeApiKeyTarget,
  CoachUndoAction,
} from "@/features/coach/types";

export function useCoachDashboardDialogs() {
  const [undoAction, setUndoAction] = useState<CoachUndoAction | null>(null);
  const [groupName, setGroupName] = useState("");
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [editGroupTarget, setEditGroupTarget] = useState<CoachEditGroupTarget | null>(null);
  const [memberPickerGroupId, setMemberPickerGroupId] = useState<number | null>(null);
  const [coachPickerGroupId, setCoachPickerGroupId] = useState<number | null>(null);
  const [managerPickerGroupId, setManagerPickerGroupId] = useState<number | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [removeMembership, setRemoveMembership] = useState<CoachRemoveMembershipTarget | null>(
    null,
  );
  const [removeCoach, setRemoveCoach] = useState<CoachRemoveCoachTarget | null>(null);
  const [removeGroup, setRemoveGroup] = useState<CoachRemoveGroupTarget | null>(null);
  const [apiKeysTarget, setApiKeysTarget] = useState<CoachApiKeysTarget | null>(null);
  const [importTargetUserId, setImportTargetUserId] = useState<number | null>(null);
  const [managedApiKeys, setManagedApiKeys] = useState<ApiKeySummary[]>([]);
  const [apiKeysFeedback, setApiKeysFeedback] = useState<string | null>(null);
  const [isApiKeysLoading, setIsApiKeysLoading] = useState(false);
  const [revokeApiKeyTarget, setRevokeApiKeyTarget] = useState<CoachRevokeApiKeyTarget | null>(
    null,
  );
  const [deleteUserTarget, setDeleteUserTarget] = useState<CoachDeleteUserTarget | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);
  const [calendarRegenerationTarget, setCalendarRegenerationTarget] =
    useState<CoachCalendarRegenerationTarget | null>(null);
  const [stageDialogUser, setStageDialogUser] = useState<CoachUserSummary | null>(null);
  const [isDeletingGroup, setIsDeletingGroup] = useState(false);

  return {
    undoAction,
    setUndoAction,
    groupName,
    setGroupName,
    isCreateGroupOpen,
    setIsCreateGroupOpen,
    editGroupTarget,
    setEditGroupTarget,
    memberPickerGroupId,
    setMemberPickerGroupId,
    coachPickerGroupId,
    setCoachPickerGroupId,
    managerPickerGroupId,
    setManagerPickerGroupId,
    selectedUserId,
    setSelectedUserId,
    removeMembership,
    setRemoveMembership,
    removeCoach,
    setRemoveCoach,
    removeGroup,
    setRemoveGroup,
    apiKeysTarget,
    setApiKeysTarget,
    importTargetUserId,
    setImportTargetUserId,
    managedApiKeys,
    setManagedApiKeys,
    apiKeysFeedback,
    setApiKeysFeedback,
    isApiKeysLoading,
    setIsApiKeysLoading,
    revokeApiKeyTarget,
    setRevokeApiKeyTarget,
    deleteUserTarget,
    setDeleteUserTarget,
    isDeletingUser,
    setIsDeletingUser,
    calendarRegenerationTarget,
    setCalendarRegenerationTarget,
    stageDialogUser,
    setStageDialogUser,
    isDeletingGroup,
    setIsDeletingGroup,
  };
}
