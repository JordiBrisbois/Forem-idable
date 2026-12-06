"use client";

import { canCoach, isAdmin, isCoach } from "@/lib/authz";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import type { SearchGoal } from "@/types/preferences";

export function useAdminDashboard() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [dashboard, setDashboard] = useState<CoachDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPromoteCoachOpen, setIsPromoteCoachOpen] = useState(false);

  const isAuthorized = isAdmin(user?.role);

  const loadDashboard = useCallback(async () => {
    if (!isAuthorized) {
      setDashboard(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setFeedback(null);

    try {
      const { response, data } = await fetchAdminDashboard();

      if (!response.ok || !data.dashboard) {
        setDashboard(null);
        setFeedback(data.error || "Accès administration indisponible.");
        return;
      }

      setDashboard(data.dashboard);
    } catch {
      setDashboard(null);
      setFeedback("Accès administration indisponible.");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthorized]);

  useEffect(() => {
    void (async () => {
      if (isAuthLoading) return;
      if (!isAuthorized) {
        setDashboard(null);
        setIsLoading(false);
        return;
      }

      await loadDashboard();
    })();
  }, [isAuthLoading, isAuthorized, loadDashboard]);

  const promotableUsers = useMemo(
    () => dashboard?.users.filter((entry) => entry.role === "user") ?? [],
    [dashboard?.users]
  );

  const managedCoaches = useMemo(
    () => dashboard?.users.filter((entry) => isCoach(entry.role)) ?? [],
    [dashboard?.users]
  );

  const promoteCoach = useCallback(
    async (userId: number) => {
      const previousDashboard = dashboard;
      setDashboard((current) =>
        current ? updateUserRoleInDashboard(current, userId, "coach") : current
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
    [dashboard]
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
        current ? updateUserRoleInDashboard(current, userId, "user") : current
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
    [dashboard]
  );

  const updateUser = useCallback(
    async (
      userId: number,
      payload: { firstName: string; lastName: string; password?: string }
    ) => {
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
                    : entry
                ),
              }
            : current
        );
        setFeedback("Utilisateur mis à jour.");
        return true;
      } catch {
        setFeedback("Mise à jour impossible.");
        return false;
      }
    },
    []
  );

  const setUserPlan = useCallback(async (userId: number, plan: "standard" | "premium") => {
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
                entry.id === userId ? { ...entry, aiPlan: plan } : entry
              ),
            }
          : current
      );
      setFeedback(plan === "premium" ? "Plan premium activé." : "Plan standard rétabli.");
      return true;
    } catch {
      setFeedback("Mise à jour du plan impossible.");
      return false;
    }
  }, []);

  const deleteUser = useCallback(async (userId: number) => {
    try {
      const { response, data } = await deleteAdminUser(userId);
      if (!response.ok) {
        setFeedback(data.error || "Suppression impossible.");
        return false;
      }
      setDashboard((current) =>
        current
          ? { ...current, users: current.users.filter((entry) => entry.id !== userId) }
          : current
      );
      setFeedback("Utilisateur supprimé.");
      return true;
    } catch {
      setFeedback("Suppression impossible.");
      return false;
    }
  }, []);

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
    [loadDashboard]
  );

  return {
    user,
    isAuthLoading,
    isAuthorized,
    dashboard,
    isLoading,
    feedback,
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