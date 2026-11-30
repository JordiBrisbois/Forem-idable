"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  createScoutJob,
  deleteScoutJob,
  getScoutJob,
  listScoutJobs,
  openScoutStream,
} from "../scoutApi";
import { ScoutJob, ScoutJobCreateInput, ScoutProgressEvent, ScoutResult } from "../scoutSchemas";

function setMissionParam(jobId: number | null) {
  if (typeof window === "undefined") return;

  const url = new URL(window.location.href);
  if (jobId === null) url.searchParams.delete("mission");
  else url.searchParams.set("mission", String(jobId));
  window.history.replaceState({}, "", url);
}

/**
 * Scout page state.
 *
 * A mission lives in the URL (`?mission=`) so a reload resumes the progress and
 * the results of a still-running job instead of starting from an empty page.
 */
export function useScoutPageState(initialJobId?: number) {
  const [jobs, setJobs] = useState<ScoutJob[]>([]);
  const [activeJob, setActiveJob] = useState<ScoutJob | null>(null);
  const [results, setResults] = useState<ScoutResult[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState<{
    step: number;
    total: number;
    found: number;
    message?: string;
  } | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const streamRef = useRef<EventSource | null>(null);
  const initialJobLoaded = useRef(false);

  const closeStream = useCallback(() => {
    streamRef.current?.close();
    streamRef.current = null;
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      const data = await listScoutJobs();
      setJobs(data.jobs);
    } catch {
      // silent fail for history
    }
  }, []);

  const connectToJob = useCallback(
    (jobId: number, notifyOnComplete = false) => {
      closeStream();

      const es = openScoutStream(jobId);
      streamRef.current = es;

      es.onmessage = (event) => {
        const data: ScoutProgressEvent = JSON.parse(event.data);

        if (data.type === "progress") {
          setProgress({
            step: data.step ?? 0,
            total: data.total ?? 1,
            found: data.found ?? 0,
            message: data.message,
          });

          if (data.found && data.found > 0) {
            void getScoutJob(jobId)
              .then((detail) => setResults(detail.results))
              .catch(() => undefined);
          }
          return;
        }

        if (data.type === "completed") {
          setProgress(null);
          closeStream();
          void getScoutJob(jobId)
            .then((detail) => {
              setActiveJob(detail.job);
              setResults(detail.results);
            })
            .catch(() => undefined);
          if (notifyOnComplete) {
            toast.success(`Mission terminée — ${data.resultCount ?? 0} résultats.`);
          }
          void loadJobs();
          return;
        }

        if (data.type === "error") {
          setProgress(null);
          closeStream();
          toast.error(data.message || "Échec de la mission.");
          void loadJobs();
        }
      };

      es.onerror = () => {
        closeStream();
        setProgress(null);
      };
    },
    [closeStream, loadJobs]
  );

  const loadJobDetail = useCallback(
    async (jobId: number) => {
      try {
        const data = await getScoutJob(jobId);
        setActiveJob(data.job);
        setResults(data.results);
        setMissionParam(jobId);

        if (data.job.status === "queued" || data.job.status === "running") {
          setProgress({
            step: data.job.completedSteps,
            total: data.job.totalSteps || 1,
            found: data.job.resultCount,
            message: data.job.status === "queued" ? "En attente dans la file..." : "Reprise…",
          });
          connectToJob(jobId);
        } else {
          closeStream();
          setProgress(null);
        }
      } catch {
        toast.error("Chargement de la mission impossible.");
      }
    },
    [closeStream, connectToJob]
  );

  const startJob = useCallback(
    async (input: ScoutJobCreateInput) => {
      setIsSubmitting(true);
      try {
        const { jobId, reused } = await createScoutJob(input);
        if (reused) toast.success("Zone déjà couverte — résultats réutilisés.");

        setMissionParam(jobId);
        setActiveJob(null);
        setResults([]);
        setProgress({ step: 0, total: 1, found: 0, message: "En attente dans la file..." });

        const detail = await getScoutJob(jobId);
        setActiveJob(detail.job);
        connectToJob(jobId, true);
        void loadJobs();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Échec du lancement.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [connectToJob, loadJobs]
  );

  const removeJob = useCallback(
    async (jobId: number) => {
      try {
        await deleteScoutJob(jobId);
        setJobs((previous) => previous.filter((job) => job.id !== jobId));

        if (activeJob?.id === jobId) {
          closeStream();
          setActiveJob(null);
          setResults([]);
          setProgress(null);
          setMissionParam(null);
        }

        toast.success("Mission supprimée.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Suppression impossible.");
      }
    },
    [activeJob, closeStream]
  );

  useEffect(() => {
    // Initial history fetch; the async setState is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (initialJobLoaded.current || !initialJobId) return;
    initialJobLoaded.current = true;
    void loadJobDetail(initialJobId);
  }, [initialJobId, loadJobDetail]);

  useEffect(() => closeStream, [closeStream]);

  return {
    jobs,
    activeJob,
    results,
    isSubmitting,
    progress,
    isHistoryOpen,
    startJob,
    loadJobDetail,
    removeJob,
    openHistory: () => setIsHistoryOpen(true),
    closeHistory: () => setIsHistoryOpen(false),
  };
}
