"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { canCoach, isAdmin, isBeneficiary, isCoach } from "@/lib/authz";

import { useCallback, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { updateUserRoleInDashboard } from "@/features/coach/dashboardState";
import { CoachDashboardData } from "@/types/coach";
import {
  createBeneficiaryAccount,
  deleteAdminUser,
  demoteCoachRole,
  fetchAdminDashboard,
  promoteCoachRole,
  updateAdminUser,
  updateAdminUserPlan,
} from "@/features/admin/adminApi";
import { queryKeys } from "@/lib/queryKeys";
import type { SearchGoal } from "@/types/preferences";

export function useAdminDashboard() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPromoteCoachOpen, setIsPromoteCoachOpen] = useState(false);

  const isAuthorized = isAdmin(user?.role);

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: async () => {
      const { data } = await fetchAdminDashboard();
      if (!data.dashboard) {
        throw new Error(data.error || "Accès administration indisponible.");
      }
      return data.dashboard;
    },
    enabled: !isAuthLoading && isAuthorized,
  });

  const dashboard = dashboardQuery.data ?? null;
  const isLoading = isAuthLoading || (isAuthorized && dashboardQuery.isPending);
  const loadError =
    dashboardQuery.error instanceof Error
      ? dashboardQuery.error.message
      : dashboardQuery.error
        ? "Accès administration indisponible."
        : null;

  const setDashboard = useCallback<React.Dispatch<React.SetStateAction<CoachDashboardData | null>>>(
    (updater) => {
      queryClient.setQueryData<CoachDashboardData | null>(queryKeys.dashboard, (current) =>
        typeof updater === "function" ? updater(current ?? null) : updater,
      );
    },
    [queryClient],
  );

  const loadDashboard = useCallback(async () => {
    setFeedback(null);
    await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  }, [queryClient]);

  const promotableUsers = useMemo(
    () => dashboard?.users.filter((entry) => isBeneficiary(entry.role)) ?? [],
    [dashboard?.users],
  );

  const managedCoaches = useMemo(
    () => dashboard?.users.filter((entry) => isCoach(entry.role)) ?? [],
    [dashboard?.users],
  );

  const promoteCoach = useCallback(
    async (userId: number) => {
      const previousDashboard = dashboard;
      setDashboard((current) =>
        current ? updateUserRoleInDashboard(current, userId, "coach") : current,
      );

      try {
        const { response, data } = await promoteCoachRole(userId);
        if (!response.ok) {
          setDashboard(previousDashboard);
          setFeedback(data.error || "Promotion coach impossible.");
          return false;
        }

        setIsPromoteCoachOpen(false);
        setFeedback("Utilisateur promu coach.");
        return true;
      } catch {
        setDashboard(previousDashboard);
        setFeedback("Promotion coach impossible.");
        return false;
      }
    },
    [dashboard, setDashboard],
  );

  const demoteCoach = useCallback(
    async (userId: number) => {
      const targetUser = dashboard?.users.find((entry) => entry.id === userId);
      if (!targetUser || !canCoach(targetUser.role)) {
        setFeedback("Utilisateur introuvable.");
        return false;
      }

      const previousDashboard = dashboard;
      setDashboard((current) =>
        current ? updateUserRoleInDashboard(current, userId, "user") : current,
      );

      try {
        const { response, data } = await demoteCoachRole(userId);
        if (!response.ok) {
          setDashboard(previousDashboard);
          setFeedback(data.error || "Retrait du rôle coach impossible.");
          return false;
        }

        setFeedback("Rôle coach retiré.");
        return true;
      } catch {
        setDashboard(previousDashboard);
        setFeedback("Retrait du rôle coach impossible.");
        return false;
      }
    },
    [dashboard, setDashboard],
  );

  const updateUser = useCallback(
    async (userId: number, payload: { firstName: string; lastName: string; password?: string }) => {
      try {
        const { response, data } = await updateAdminUser(userId, payload);
        if (!response.ok) {
          setFeedback(data.error || "Mise à jour impossible.");
          return false;
        }
        setDashboard((current) =>
          current
            ? {
                ...current,
                users: current.users.map((entry) =>
                  entry.id === userId
                    ? { ...entry, firstName: payload.firstName, lastName: payload.lastName }
                    : entry,
                ),
              }
            : current,
        );
        setFeedback("Utilisateur mis à jour.");
        return true;
      } catch {
        setFeedback("Mise à jour impossible.");
        return false;
      }
    },
    [setDashboard],
  );

  const setUserPlan = useCallback(
    async (userId: number, plan: "standard" | "premium") => {
      try {
        const { response, data } = await updateAdminUserPlan(userId, plan);
        if (!response.ok) {
          setFeedback(data.error || "Mise à jour du plan impossible.");
          return false;
        }
        setDashboard((current) =>
          current
            ? {
                ...current,
                users: current.users.map((entry) =>
                  entry.id === userId ? { ...entry, aiPlan: plan } : entry,
                ),
              }
            : current,
        );
        setFeedback(plan === "premium" ? "Plan premium activé." : "Plan standard rétabli.");
        return true;
      } catch {
        setFeedback("Mise à jour du plan impossible.");
        return false;
      }
    },
    [setDashboard],
  );

  const deleteUser = useCallback(
    async (userId: number) => {
      try {
        const { response, data } = await deleteAdminUser(userId);
        if (!response.ok) {
          setFeedback(data.error || "Suppression impossible.");
          return false;
        }
        setDashboard((current) =>
          current
            ? { ...current, users: current.users.filter((entry) => entry.id !== userId) }
            : current,
        );
        setFeedback("Utilisateur supprimé.");
        return true;
      } catch {
        setFeedback("Suppression impossible.");
        return false;
      }
    },
    [setDashboard],
  );

  const createUser = useCallback(
    async (payload: {
      email: string;
      firstName: string;
      lastName: string;
      password?: string;
      searchGoal?: SearchGoal;
    }) => {
      try {
        const { response, data } = await createBeneficiaryAccount(payload);
        if (!response.ok || !data.user) {
          setFeedback(data.error || "Création impossible.");
          return null;
        }
        await loadDashboard();
        setFeedback("Bénéficiaire créé.");
        return data;
      } catch {
        setFeedback("Création impossible.");
        return null;
      }
    },
    [loadDashboard],
  );

  return {
    user,
    isAuthLoading,
    isAuthorized,
    dashboard,
    isLoading,
    feedback: feedback ?? loadError,
    isPromoteCoachOpen,
    setIsPromoteCoachOpen,
    promotableUsers,
    managedCoaches,
    loadDashboard,
    promoteCoach,
    demoteCoach,
    updateUser,
    setUserPlan,
    deleteUser,
    createUser,
  };
}
