"use client";

import { useCallback, useState } from "react";
import { del, patch, post } from "@/lib/api/client";
import { requestCoachApplicationNote } from "@/features/coach/coachDashboardApi";
import { JobApplication, JobApplicationPatch } from "@/types/application";

export function useCoachApplicationActions(input: {
  applyApplicationUpdate: (userId: number, application: JobApplication) => void;
  loadDashboard: (options?: { preserveFeedback?: boolean }) => Promise<void>;
  removeApplicationLocally: (userId: number, jobId: string) => void;
  setFeedback: (value: string | null) => void;
  onImportComplete?: () => void;
}) {
  const [isImportingApplications, setIsImportingApplications] = useState(false);
  const [savingCoachNoteKey, setSavingCoachNoteKey] = useState<string | null>(null);

  const savePrivateCoachNote = useCallback(
    async (userId: number, jobId: string, content: string) => {
      setSavingCoachNoteKey(`private:${jobId}`);

      const { response, data } = await requestCoachApplicationNote({
        userId,
        jobId,
        action: "save-private",
        content,
      });
      if (!response.ok) {
        input.setFeedback(data.error || "Note coach impossible à enregistrer.");
        setSavingCoachNoteKey(null);
        return false;
      }

      input.setFeedback("Note privée enregistrée.");
      if (data.application) {
        input.applyApplicationUpdate(userId, data.application);
      }
      setSavingCoachNoteKey(null);
      return true;
    },
    [input],
  );

  const createSharedCoachNote = useCallback(
    async (userId: number, jobId: string, content: string) => {
      setSavingCoachNoteKey(`create:${jobId}`);

      const { response, data } = await requestCoachApplicationNote({
        userId,
        jobId,
        action: "create-shared",
        content,
      });
      if (!response.ok) {
        input.setFeedback(data.error || "Note partagée impossible à créer.");
        setSavingCoachNoteKey(null);
        return false;
      }

      input.setFeedback("Note partagée enregistrée.");
      if (data.application) {
        input.applyApplicationUpdate(userId, data.application);
      }
      setSavingCoachNoteKey(null);
      return true;
    },
    [input],
  );

  const updateSharedCoachNote = useCallback(
    async (userId: number, jobId: string, noteId: string, content: string) => {
      setSavingCoachNoteKey(`shared:${noteId}`);

      const { response, data } = await requestCoachApplicationNote({
        userId,
        jobId,
        noteId,
        action: "update-shared",
        content,
      });
      if (!response.ok) {
        input.setFeedback(data.error || "Note partagée impossible à mettre à jour.");
        setSavingCoachNoteKey(null);
        return false;
      }

      input.setFeedback("Note partagée mise à jour.");
      if (data.application) {
        input.applyApplicationUpdate(userId, data.application);
      }
      setSavingCoachNoteKey(null);
      return true;
    },
    [input],
  );

  const deleteSharedCoachNote = useCallback(
    async (userId: number, jobId: string, noteId: string) => {
      setSavingCoachNoteKey(`delete:${noteId}`);

      const { response, data } = await requestCoachApplicationNote({
        userId,
        jobId,
        noteId,
        action: "delete-shared",
      });
      if (!response.ok) {
        input.setFeedback(data.error || "Suppression de la note partagée impossible.");
        setSavingCoachNoteKey(null);
        return false;
      }

      input.setFeedback("Note partagée supprimée.");
      if (data.application) {
        input.applyApplicationUpdate(userId, data.application);
      }
      setSavingCoachNoteKey(null);
      return true;
    },
    [input],
  );

  const importApplicationsForUser = useCallback(
    async (
      userId: number,
      dateFormat: "dmy" | "mdy",
      rows: Array<{
        company: string;
        contractType: string;
        title: string;
        location: string;
        appliedAt: string;
        status: string;
        notes: string;
      }>,
    ) => {
      setIsImportingApplications(true);

      try {
        const { data } = await post<{
          importedCount?: number;
          createdCount?: number;
          updatedCount?: number;
          ignoredCount?: number;
        }>(`/api/coach/users/${userId}/applications`, { dateFormat, rows });

        input.setFeedback(
          `Import CSV terminé: ${data.importedCount ?? rows.length} candidature${(data.importedCount ?? rows.length) > 1 ? "s" : ""} ajoutée${(data.importedCount ?? rows.length) > 1 ? "s" : ""}.`,
        );
        input.onImportComplete?.();
        await input.loadDashboard({ preserveFeedback: true });
        return {
          importedCount: data.importedCount ?? rows.length,
          createdCount: data.createdCount ?? 0,
          updatedCount: data.updatedCount ?? 0,
          ignoredCount: data.ignoredCount ?? 0,
        };
      } catch (error) {
        input.setFeedback(
          error instanceof Error && error.message ? error.message : "Import CSV impossible.",
        );
        return null;
      } finally {
        setIsImportingApplications(false);
      }
    },
    [input],
  );

  const updateManagedApplication = useCallback(
    async (userId: number, jobId: string, nextPatch: JobApplicationPatch) => {
      try {
        const { data } = await patch<{ application?: JobApplication }>(
          `/api/coach/users/${userId}/applications/${jobId}`,
          { patch: nextPatch },
        );
        if (!data.application) {
          input.setFeedback("Mise à jour de la candidature impossible.");
          return false;
        }
        input.setFeedback("Candidature mise à jour.");
        input.applyApplicationUpdate(userId, data.application);
        return true;
      } catch (error) {
        input.setFeedback(
          error instanceof Error && error.message
            ? error.message
            : "Mise à jour de la candidature impossible.",
        );
        return false;
      }
    },
    [input],
  );

  const deleteManagedApplication = useCallback(
    async (userId: number, jobId: string) => {
      try {
        await del(`/api/coach/users/${userId}/applications/${jobId}`);
        input.setFeedback("Candidature supprimée.");
        input.removeApplicationLocally(userId, jobId);
        return true;
      } catch (error) {
        input.setFeedback(
          error instanceof Error && error.message
            ? error.message
            : "Suppression de la candidature impossible.",
        );
        return false;
      }
    },
    [input],
  );

  return {
    createSharedCoachNote,
    deleteManagedApplication,
    deleteSharedCoachNote,
    importApplicationsForUser,
    isImportingApplications,
    savePrivateCoachNote,
    savingCoachNoteKey,
    updateManagedApplication,
    updateSharedCoachNote,
  };
}
