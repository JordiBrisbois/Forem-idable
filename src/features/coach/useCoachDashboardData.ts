"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { canCoach } from "@/lib/authz";
import { fetchCoachDashboard } from "@/features/coach/coachDashboardApi";
import {
  addMembershipToDashboard,
  addCoachAssignmentToDashboard,
  applyApplicationUpdateToDashboard,
  insertGroupIntoDashboard,
  removeApplicationFromDashboard,
  removeCoachAssignmentFromDashboard,
  removeGroupFromDashboard,
  removeMembershipFromDashboard,
  replaceGroupIdInDashboard,
  setGroupManagerInDashboard,
  updateGroupInDashboard,
  updateManagedUserInDashboard,
  updateUserStageInDashboard,
} from "@/features/coach/dashboardState";
import { queryKeys } from "@/lib/queryKeys";
import { AuthUser } from "@/types/auth";
import { JobApplication } from "@/types/application";
import { CoachDashboardData, CoachUserSummary } from "@/types/coach";

interface UseCoachDashboardDataOptions {
  user: AuthUser | null;
  isAuthLoading: boolean;
}

export function useCoachDashboardData({ user, isAuthLoading }: UseCoachDashboardDataOptions) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const isCoach = Boolean(user && canCoach(user.role));

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: async () => {
      const { data } = await fetchCoachDashboard();
      if (!data.dashboard) {
        throw new Error(data.error || "Accès coach indisponible.");
      }
      return data.dashboard;
    },
    enabled: !isAuthLoading && isCoach,
  });

  const dashboard = dashboardQuery.data ?? null;
  const isLoading = isAuthLoading || (isCoach && dashboardQuery.isPending);
  const loadError =
    dashboardQuery.error instanceof Error
      ? dashboardQuery.error.message
      : dashboardQuery.error
        ? "Accès coach indisponible."
        : null;

  const setDashboard = useCallback<React.Dispatch<React.SetStateAction<CoachDashboardData | null>>>(
    (updater) => {
      queryClient.setQueryData<CoachDashboardData | null>(queryKeys.dashboard, (current) =>
        typeof updater === "function" ? updater(current ?? null) : updater
      );
    },
    [queryClient]
  );

  const applyApplicationUpdate = useCallback(
    (userId: number, application: JobApplication) => {
      setDashboard((current) => {
        if (!current) return current;
        return applyApplicationUpdateToDashboard(current, userId, application);
      });
    },
    [setDashboard]
  );

  const removeApplicationLocally = useCallback(
    (userId: number, jobId: string) => {
      setDashboard((current) => {
        if (!current) return current;
        return removeApplicationFromDashboard(current, userId, jobId);
      });
    },
    [setDashboard]
  );

  const removeMembershipLocally = useCallback(
    (groupId: number, userId: number) => {
      setDashboard((current) => {
        if (!current) return current;
        return removeMembershipFromDashboard(current, groupId, userId);
      });
    },
    [setDashboard]
  );

  const addMembershipLocally = useCallback(
    (groupId: number, userId: number) => {
      setDashboard((current) => {
        if (!current) return current;
        return addMembershipToDashboard(current, groupId, userId);
      });
    },
    [setDashboard]
  );

  const addCoachLocally = useCallback(
    (groupId: number, coachId: number) => {
      setDashboard((current) => {
        if (!current) return current;
        return addCoachAssignmentToDashboard(current, groupId, coachId);
      });
    },
    [setDashboard]
  );

  const removeCoachLocally = useCallback(
    (groupId: number, coachId: number) => {
      setDashboard((current) => {
        if (!current) return current;
        return removeCoachAssignmentFromDashboard(current, groupId, coachId);
      });
    },
    [setDashboard]
  );

  const setGroupManagerLocally = useCallback(
    (groupId: number, coachId: number) => {
      setDashboard((current) => {
        if (!current) return current;
        return setGroupManagerInDashboard(current, groupId, coachId);
      });
    },
    [setDashboard]
  );

  const updateGroupLocally = useCallback(
    (
      groupId: number,
      patch: { name?: string; programId?: number | null; programName?: string | null }
    ) => {
      setDashboard((current) => {
        if (!current) return current;
        return updateGroupInDashboard(current, groupId, patch);
      });
    },
    [setDashboard]
  );

  const updateManagedUserLocally = useCallback(
    (userId: number, patch: Pick<CoachUserSummary, "firstName" | "lastName">) => {
      setDashboard((current) => {
        if (!current) return current;
        return updateManagedUserInDashboard(current, userId, patch);
      });
    },
    [setDashboard]
  );

  const addGroupLocally = useCallback(
    (input: {
      id: number;
      name: string;
      createdAt: string;
      createdBy: {
        id: number;
        email: string;
        firstName: string;
        lastName: string;
      };
      managerCoachId: number | null;
      initialCoach?: Pick<
        CoachUserSummary,
        "id" | "email" | "firstName" | "lastName" | "role" | "lastSeenAt"
      > | null;
    }) => {
      setDashboard((current) => {
        if (!current) return current;
        return insertGroupIntoDashboard(current, input);
      });
    },
    [setDashboard]
  );

  const replaceGroupIdLocally = useCallback(
    (currentGroupId: number, nextGroupId: number) => {
      setDashboard((current) => {
        if (!current) return current;
        return replaceGroupIdInDashboard(current, currentGroupId, nextGroupId);
      });
    },
    [setDashboard]
  );

  const removeGroupLocally = useCallback(
    (groupId: number) => {
      setDashboard((current) => {
        if (!current) return current;
        return removeGroupFromDashboard(current, groupId);
      });
    },
    [setDashboard]
  );

  const updateBeneficiaryStage = useCallback(
    async (userId: number, stage: string, reason?: string) => {
      const previousStage = dashboard?.users.find((u) => u.id === userId)?.beneficiaryStage;

      setDashboard((current) => {
        if (!current) return current;
        return updateUserStageInDashboard(
          current,
          userId,
          stage as CoachUserSummary["beneficiaryStage"]
        );
      });

      const response = await fetch(`/api/coach/users/${userId}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage, reason }),
      });

      if (!response.ok) {
        setDashboard((current) => {
          if (!current || !previousStage) return current;
          return updateUserStageInDashboard(current, userId, previousStage);
        });
        toast.error("Changement d'étape impossible.");
        return;
      }

      toast.success("Étape mise à jour.");
    },
    [dashboard, setDashboard]
  );

  const loadDashboard = useCallback(
    async (options?: { preserveFeedback?: boolean }) => {
      if (!options?.preserveFeedback) {
        setFeedback(null);
      }

      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
    [queryClient]
  );

  return {
    dashboard,
    setDashboard,
    isLoading,
    feedback: feedback ?? loadError,
    setFeedback,
    loadDashboard,
    applyApplicationUpdate,
    removeApplicationLocally,
    removeMembershipLocally,
    addMembershipLocally,
    addCoachLocally,
    removeCoachLocally,
    setGroupManagerLocally,
    updateGroupLocally,
    updateManagedUserLocally,
    addGroupLocally,
    replaceGroupIdLocally,
    removeGroupLocally,
    updateBeneficiaryStage,
  };
}
