"use client";

import { useCallback, useMemo } from "react";
import { useApplicationDialogs } from "@/features/applications/hooks/useApplicationDialogs";
import { useApplicationDrafts } from "@/features/applications/hooks/useApplicationDrafts";
import { ApplicationStatus, JobApplication } from "@/types/application";
import { InterviewFormState } from "@/features/applications/components/InterviewDialog";

interface UseApplicationActionsOptions {
  applications: JobApplication[];
  dialogs: ReturnType<typeof useApplicationDialogs>;
  drafts: ReturnType<typeof useApplicationDrafts>;
  notifyActionError: (message: string) => void;
  markCoachUpdateSeen: (application: JobApplication | null) => void;
  applyStatusMutators: {
    persistInProgress: (jobId: string) => Promise<boolean>;
    persistAccepted: (jobId: string) => Promise<boolean>;
    persistRejected: (jobId: string) => Promise<boolean>;
    persistFollowUp: (jobId: string) => Promise<boolean>;
    persistInterview: (
      jobId: string,
      interviewAt: string,
      interviewDetails?: string,
    ) => Promise<boolean>;
    persistInterviewClear: (jobId: string) => Promise<boolean>;
    persistFollowUpDone: (jobId: string) => Promise<boolean>;
    saveNotes: (jobId: string, notes: string) => Promise<boolean>;
    saveProofs: (jobId: string, proofs: string) => Promise<boolean>;
    removeApplication: (jobId: string) => Promise<boolean>;
  };
  setInterviewForm: (next: InterviewFormState) => void;
}

export function useApplicationActions({
  applications,
  dialogs,
  drafts,
  notifyActionError,
  markCoachUpdateSeen,
  applyStatusMutators,
  setInterviewForm,
}: UseApplicationActionsOptions) {
  const {
    persistInProgress,
    persistAccepted,
    persistRejected,
    persistFollowUp,
    persistInterview,
    persistFollowUpDone,
    saveNotes,
    saveProofs,
    removeApplication,
  } = applyStatusMutators;

  const selectedApplication = useMemo(
    () => applications.find((entry) => entry.job.id === dialogs.detailsJobId) ?? null,
    [applications, dialogs.detailsJobId],
  );
  const deleteApplication = useMemo(
    () => applications.find((entry) => entry.job.id === dialogs.deleteJobId) ?? null,
    [applications, dialogs.deleteJobId],
  );

  const currentNotesDraft = selectedApplication
    ? (drafts.notesDrafts[selectedApplication.job.id] ?? selectedApplication.notes ?? "")
    : "";
  const currentProofsDraft = selectedApplication
    ? (drafts.proofsDrafts[selectedApplication.job.id] ?? selectedApplication.proofs ?? "")
    : "";

  const openDetails = useCallback(
    (jobId: string) => {
      dialogs.openDetails(jobId);
      markCoachUpdateSeen(applications.find((entry) => entry.job.id === jobId) ?? null);
    },
    [applications, dialogs, markCoachUpdateSeen],
  );

  const applyStatus = useCallback(
    (jobId: string, status: ApplicationStatus) => {
      void (async () => {
        if (status === "accepted") {
          const saved = await persistAccepted(jobId);
          if (!saved) notifyActionError("Impossible de passer la candidature en acceptée.");
          return;
        }
        if (status === "rejected") {
          const saved = await persistRejected(jobId);
          if (!saved) notifyActionError("Impossible de passer la candidature en refusée.");
          return;
        }
        if (status === "follow_up") {
          const saved = await persistFollowUp(jobId);
          if (!saved) notifyActionError("Impossible de marquer la candidature en relance.");
          return;
        }
        if (status === "interview") {
          const existing = applications.find((entry) => entry.job.id === jobId);
          if (existing?.interviewAt) {
            const saved = await persistInterview(
              jobId,
              existing.interviewAt,
              existing.interviewDetails ?? undefined,
            );
            if (!saved) notifyActionError("Impossible de mettre à jour l'entretien.");
          } else {
            dialogs.openInterview(jobId);
            setInterviewForm({
              interviewAt: "",
              interviewDetails: existing?.interviewDetails ?? "",
            });
          }
          return;
        }

        const saved = await persistInProgress(jobId);
        if (!saved) notifyActionError("Impossible de repasser la candidature en cours.");
      })();
    },
    [
      applications,
      dialogs,
      notifyActionError,
      persistAccepted,
      persistFollowUp,
      persistInProgress,
      persistInterview,
      persistRejected,
      setInterviewForm,
    ],
  );

  const saveSelectedNotes = useCallback(async () => {
    if (!selectedApplication) return;
    const saved = await saveNotes(selectedApplication.job.id, currentNotesDraft);
    if (!saved) {
      notifyActionError("Impossible d'enregistrer les notes.");
      return;
    }
    drafts.clearDrafts(selectedApplication.job.id);
  }, [currentNotesDraft, drafts, notifyActionError, saveNotes, selectedApplication]);

  const saveSelectedProofs = useCallback(async () => {
    if (!selectedApplication) return;
    const saved = await saveProofs(selectedApplication.job.id, currentProofsDraft);
    if (!saved) {
      notifyActionError("Impossible d'enregistrer les preuves.");
      return;
    }
    drafts.clearDrafts(selectedApplication.job.id);
  }, [currentProofsDraft, drafts, notifyActionError, saveProofs, selectedApplication]);

  const confirmDelete = useCallback(() => {
    if (!deleteApplication) return;
    void (async () => {
      const deleted = await removeApplication(deleteApplication.job.id);
      if (!deleted) {
        notifyActionError("Impossible de supprimer la candidature.");
        return;
      }

      if (dialogs.detailsJobId === deleteApplication.job.id) dialogs.closeDetails();
      dialogs.closeDelete();
    })();
  }, [deleteApplication, dialogs, notifyActionError, removeApplication]);

  const markFollowUpDone = useCallback(
    (jobId: string) => {
      void (async () => {
        const saved = await persistFollowUpDone(jobId);
        if (!saved) {
          notifyActionError("Impossible d'enregistrer la relance.");
        }
      })();
    },
    [notifyActionError, persistFollowUpDone],
  );

  return {
    selectedApplication,
    deleteApplication,
    currentNotesDraft,
    currentProofsDraft,
    openDetails,
    applyStatus,
    saveSelectedNotes,
    saveSelectedProofs,
    confirmDelete,
    markFollowUpDone,
  };
}
