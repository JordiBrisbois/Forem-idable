"use client";

import { useCallback, useState } from "react";
import {
  createAdminFeaturedSearch,
  deleteAdminFeaturedSearch,
  updateAdminFeaturedSearch,
} from "@/features/admin/adminApi";
import type { useAdminResource } from "@/features/admin/hooks/useAdminResource";
import { FeaturedSearchPayload } from "@/features/featured-searches/featuredSearchSchema";
import { FeaturedSearch } from "@/types/featuredSearch";

type FeaturedSearchesState = ReturnType<typeof useAdminResource<FeaturedSearch>>;

export function useAdminFeaturedSearchActions(featuredSearchesState: FeaturedSearchesState) {
  const [isSavingFeaturedSearch, setIsSavingFeaturedSearch] = useState(false);
  const [savingFeaturedSearchId, setSavingFeaturedSearchId] = useState<number | null>(null);
  const [isDeletingFeaturedSearch, setIsDeletingFeaturedSearch] = useState(false);

  const createFeaturedSearch = useCallback(
    async (payload: FeaturedSearchPayload) => {
      setIsSavingFeaturedSearch(true);
      setSavingFeaturedSearchId(null);

      try {
        const { response, data } = await createAdminFeaturedSearch(payload);

        if (!response.ok || !data.featuredSearch) {
          featuredSearchesState.setFeedback(data.error || "Création impossible.");
          return false;
        }

        featuredSearchesState.setItems((current) =>
          [...current, data.featuredSearch!].sort(
            (left, right) => left.sortOrder - right.sortOrder,
          ),
        );
        featuredSearchesState.setFeedback(
          `Recherche mise en avant créée: ${data.featuredSearch!.title}.`,
        );
        return true;
      } catch {
        featuredSearchesState.setFeedback("Création impossible.");
        return false;
      } finally {
        setIsSavingFeaturedSearch(false);
        setSavingFeaturedSearchId(null);
      }
    },
    [featuredSearchesState],
  );

  const updateFeaturedSearch = useCallback(
    async (id: number, payload: FeaturedSearchPayload) => {
      setIsSavingFeaturedSearch(true);
      setSavingFeaturedSearchId(id);

      try {
        const { response, data } = await updateAdminFeaturedSearch(id, payload);

        if (!response.ok || !data.featuredSearch) {
          featuredSearchesState.setFeedback(data.error || "Mise à jour impossible.");
          return false;
        }

        featuredSearchesState.setItems((current) =>
          current
            .map((entry) => (entry.id === id ? data.featuredSearch! : entry))
            .sort((left, right) => left.sortOrder - right.sortOrder),
        );
        featuredSearchesState.setFeedback(
          `Recherche mise en avant mise à jour: ${data.featuredSearch!.title}.`,
        );
        return true;
      } catch {
        featuredSearchesState.setFeedback("Mise à jour impossible.");
        return false;
      } finally {
        setIsSavingFeaturedSearch(false);
        setSavingFeaturedSearchId(null);
      }
    },
    [featuredSearchesState],
  );

  const deleteFeaturedSearch = useCallback(
    async (id: number) => {
      setIsDeletingFeaturedSearch(true);

      try {
        const target = featuredSearchesState.items.find((entry) => entry.id === id) ?? null;
        const { response, data } = await deleteAdminFeaturedSearch(id);

        if (!response.ok) {
          featuredSearchesState.setFeedback(data.error || "Suppression impossible.");
          return false;
        }

        featuredSearchesState.setItems((current) => current.filter((entry) => entry.id !== id));
        featuredSearchesState.setFeedback(
          target
            ? `Recherche mise en avant supprimée: ${target.title}.`
            : "Recherche mise en avant supprimée.",
        );
        return true;
      } catch {
        featuredSearchesState.setFeedback("Suppression impossible.");
        return false;
      } finally {
        setIsDeletingFeaturedSearch(false);
      }
    },
    [featuredSearchesState],
  );

  return {
    isSavingFeaturedSearch,
    savingFeaturedSearchId,
    isDeletingFeaturedSearch,
    createFeaturedSearch,
    updateFeaturedSearch,
    deleteFeaturedSearch,
  };
}
