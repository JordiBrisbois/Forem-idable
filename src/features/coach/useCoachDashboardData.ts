"use client";

import { useCallback, useEffect, useState } from "react";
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
import { AuthUser } from "@/types/auth";
import { JobApplication } from "@/types/application";
import { CoachDashboardData, CoachUserSummary } from "@/types/coach";

interface UseCoachDashboardDataOptions {
  user: AuthUser | null;
  isAuthLoading: boolean;
}

export function useCoachDashboardData({ user, isAuthLoading }: UseCoachDashboardDataOptions) {
  const [dashboard, setDashboard] = useState<CoachDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const applyApplicationUpdate = useCallback((userId: number, application: JobApplication) => {
    setDashboard((current) => {
      if (!current) return current;
      return applyApplicationUpdateToDashboard(current, userId, application);
    });
  }, []);

  const removeApplicationLocally = useCallback((userId: number, jobId: string) => {
    setDashboard((current) => {
      if (!current) return current;
      return removeApplicationFromDashboard(current, userId, jobId);
    });
  }, []);

  const removeMembershipLocally = useCallback((groupId: number, userId: number) => {
    setDashboard((current) => {
      if (!current) return current;
      return removeMembershipFromDashboard(current, groupId, userId);
    });
  }, []);

  const addMembershipLocally = useCallback((groupId: number, userId: number) => {
    setDashboard((current) => {
      if (!current) return current;
      return addMembershipToDashboard(current, groupId, userId);
    });
  }, []);

  const addCoachLocally = useCallback((groupId: number, coachId: number) => {
    setDashboard((current) => {
      if (!current) return current;
      return addCoachAssignmentToDashboard(current, groupId, coachId);
    });
  }, []);

  const removeCoachLocally = useCallback((groupId: number, coachId: number) => {
    setDashboard((current) => {
      if (!current) return current;
      return removeCoachAssignmentFromDashboard(current, groupId, coachId);
    });
  }, []);

  const setGroupManagerLocally = useCallback((groupId: number, coachId: number) => {
    setDashboard((current) => {
      if (!current) return current;
      return setGroupManagerInDashboard(current, groupId, coachId);
    });
  }, []);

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
    []
  );

  const updateManagedUserLocally = useCallback(
    (userId: number, patch: Pick<CoachUserSummary, "firstName" | "lastName">) => {
      setDashboard((current) => {
        if (!current) return current;
        return updateManagedUserInDashboard(current, userId, patch);
      });
    },
    []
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
    []
  );

  const replaceGroupIdLocally = useCallback((currentGroupId: number, nextGroupId: number) => {
    setDashboard((current) => {
      if (!current) return current;
      return replaceGroupIdInDashboard(current, currentGroupId, nextGroupId);
    });
  }, []);

  const removeGroupLocally = useCallback((groupId: number) => {
    setDashboard((current) => {
      if (!current) return current;
      return removeGroupFromDashboard(current, groupId);
    });
  }, []);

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
    [dashboard]
  );

  const loadDashboard = useCallback(async (options?: { preserveFeedback?: boolean }) => {
    setIsLoading(true);
    if (!options?.preserveFeedback) {
      setFeedback(null);
    }

    try {
      const { response, data } = await fetchCoachDashboard();

      if (!response.ok || !data.dashboard) {
        setDashboard(null);
        setFeedback(data.error || "Accès coach indisponible.");
        return;
      }

      setDashboard(data.dashboard);
    } catch {
      setDashboard(null);
      setFeedback("Accès coach indisponible.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      if (isAuthLoading) return;
      if (!user || !canCoach(user.role)) {
        setIsLoading(false);
        return;
      }

      await loadDashboard();
    })();
  }, [isAuthLoading, user, loadDashboard]);

  return {
    dashboard,
    setDashboard,
    isLoading,
    feedback,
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
