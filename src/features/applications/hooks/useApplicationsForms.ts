"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { useApplicationDialogs } from "@/features/applications/hooks/useApplicationDialogs";
import { ApplicationStatus, JobApplication } from "@/types/application";
import { InterviewFormState } from "@/features/applications/components/InterviewDialog";
import { ManualApplicationFormState } from "@/features/applications/components/ManualApplicationDialog";

export function createManualForm(): ManualApplicationFormState {
  return {
    company: "",
    title: "",
    contractType: "",
    location: "",
    appliedAt: format(new Date(), "yyyy-MM-dd"),
    status: "in_progress",
    notes: "",
    proofs: "",
    url: "",
  };
}

function createEmptyInterviewForm(): InterviewFormState {
  return {
    interviewAt: "",
    interviewDetails: "",
  };
}

interface UseApplicationsFormsOptions {
  applications: JobApplication[];
  dialogs: ReturnType<typeof useApplicationDialogs>;
  addManualApplication: (input: {
    company: string;
    title: string;
    contractType: string;
    location: string;
    appliedAt?: string;
    status?: ApplicationStatus;
    notes?: string;
    proofs?: string;
    url?: string;
  }) => Promise<boolean>;
  persistInterview: (
    jobId: string,
    interviewAt: string,
    interviewDetails?: string,
  ) => Promise<boolean>;
  persistInterviewClear: (jobId: string) => Promise<boolean>;
  notifyActionError: (message: string) => void;
}

export function useApplicationsForms({
  applications,
  dialogs,
  addManualApplication,
  persistInterview,
  persistInterviewClear,
  notifyActionError,
}: UseApplicationsFormsOptions) {
  const [manualForm, setManualForm] = useState<ManualApplicationFormState>(createManualForm);
  const [interviewForm, setInterviewForm] = useState<InterviewFormState>(createEmptyInterviewForm);

  // Pre-fill manual application form from query params (e.g. from Scout).
  // One-shot initialization on mount: synchronising form state from URL data on
  // first render has no cleaner hook, hence the disabled dependency rule.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const company = params.get("company");
    const url = params.get("url");
    const location = params.get("location");

    if (company || url || location) {
      // Clean query params first so a refresh does not reopen the dialog.
      window.history.replaceState({}, "", window.location.pathname);

      void (async () => {
        setManualForm((prev) => ({
          ...prev,
          company: company ?? prev.company,
          url: url ?? prev.url,
          location: location ?? prev.location,
        }));
        dialogs.openCreate();
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const interviewApplication = useMemo(
    () => applications.find((entry) => entry.job.id === dialogs.interviewJobId) ?? null,
    [applications, dialogs.interviewJobId],
  );

  const resetManualForm = useCallback(() => {
    setManualForm(createManualForm());
  }, []);

  const resetInterviewDialog = useCallback(() => {
    dialogs.closeInterview();
    setInterviewForm(createEmptyInterviewForm());
  }, [dialogs]);

  const submitManualForm = useCallback(async () => {
    if (!manualForm.company.trim() || !manualForm.title.trim()) return;

    const saved = await addManualApplication({
      company: manualForm.company.trim(),
      title: manualForm.title.trim(),
      contractType: manualForm.contractType.trim(),
      location: manualForm.location.trim(),
      appliedAt: manualForm.appliedAt,
      status: manualForm.status,
      notes: manualForm.notes.trim(),
      proofs: manualForm.proofs.trim(),
      url: manualForm.url.trim(),
    });
    if (!saved) {
      notifyActionError("Impossible d'ajouter la candidature manuelle.");
      return;
    }

    resetManualForm();
    dialogs.closeCreate();
  }, [addManualApplication, dialogs, manualForm, notifyActionError, resetManualForm]);

  const openInterviewModal = useCallback(
    (application: JobApplication) => {
      const date = application.interviewAt ? new Date(application.interviewAt) : null;
      const interviewAt =
        date && !Number.isNaN(date.getTime()) ? format(date, "yyyy-MM-dd'T'HH:mm") : "";

      dialogs.openInterview(application.job.id);
      setInterviewForm({
        interviewAt,
        interviewDetails: application.interviewDetails ?? "",
      });
    },
    [dialogs],
  );

  const submitInterview = useCallback(async () => {
    if (!interviewApplication || !interviewForm.interviewAt) return;

    const interviewAt = new Date(interviewForm.interviewAt);
    if (Number.isNaN(interviewAt.getTime())) return;

    const saved = await persistInterview(
      interviewApplication.job.id,
      interviewAt.toISOString(),
      interviewForm.interviewDetails.trim(),
    );
    if (saved) {
      resetInterviewDialog();
      return;
    }
    notifyActionError("Impossible d'enregistrer l'entretien.");
  }, [
    interviewApplication,
    interviewForm,
    notifyActionError,
    persistInterview,
    resetInterviewDialog,
  ]);

  const removeInterview = useCallback(async () => {
    if (!interviewApplication) return;
    const cleared = await persistInterviewClear(interviewApplication.job.id);
    if (cleared) {
      resetInterviewDialog();
      return;
    }
    notifyActionError("Impossible de supprimer l'entretien.");
  }, [interviewApplication, notifyActionError, persistInterviewClear, resetInterviewDialog]);

  return {
    manualForm,
    setManualForm,
    interviewForm,
    setInterviewForm,
    interviewApplication,
    resetManualForm,
    resetInterviewDialog,
    submitManualForm,
    openInterviewModal,
    submitInterview,
    removeInterview,
  };
}
