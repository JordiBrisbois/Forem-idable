"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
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

function isRunning(job: ScoutJob) {
  return job.status === "queued" || job.status === "running";
}

/**
 * Scout page state.
 *
 * A mission lives in the URL (`?mission=`) so a reload resumes the progress and
 * the results of a still-running job instead of starting from an empty page.
 */
export function useScoutPageState(initialJobId?: number) {
  const queryClient = useQueryClient();
  const [activeJobId, setActiveJobId] = useState<number | null>(initialJobId ?? null);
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

  const jobsQuery = useQuery({
    queryKey: queryKeys.scout.jobs,
    queryFn: async () => {
      const data = await listScoutJobs();
      return data.jobs;
    },
    refetchInterval: (query) => {
      const jobs = query.state.data;
      return jobs?.some(isRunning) ? 15_000 : false;
    },
  });

  const jobDetailQuery = useQuery({
    queryKey: queryKeys.scout.job(activeJobId ?? 0),
    queryFn: () => getScoutJob(activeJobId as number),
    enabled: activeJobId !== null,
  });

  const jobs = jobsQuery.data ?? [];
  const activeJob: ScoutJob | null = jobDetailQuery.data?.job ?? null;
  const results: ScoutResult[] = jobDetailQuery.data?.results ?? [];

  const closeStream = useCallback(() => {
    streamRef.current?.close();
    streamRef.current = null;
  }, []);

  const loadJobs = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.scout.jobs });
  }, [queryClient]);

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
            void queryClient.invalidateQueries({
              queryKey: queryKeys.scout.job(jobId),
            });
          }
          return;
        }

        if (data.type === "completed") {
          setProgress(null);
          closeStream();
          void queryClient.invalidateQueries({ queryKey: queryKeys.scout.job(jobId) });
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
          void queryClient.invalidateQueries({ queryKey: queryKeys.scout.job(jobId) });
          void loadJobs();
        }
      };

      es.onerror = () => {
        closeStream();
        setProgress(null);
      };
    },
    [closeStream, loadJobs, queryClient]
  );

  const loadJobDetail = useCallback(
    async (jobId: number) => {
      setActiveJobId(jobId);
      setMissionParam(jobId);

      try {
        const detail = await queryClient.fetchQuery({
          queryKey: queryKeys.scout.job(jobId),
          queryFn: () => getScoutJob(jobId),
        });

        if (isRunning(detail.job)) {
          setProgress({
            step: detail.job.completedSteps,
            total: detail.job.totalSteps || 1,
            found: detail.job.resultCount,
            message:
              detail.job.status === "queued" ? "En attente dans la file..." : "Reprise…",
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
    [closeStream, connectToJob, queryClient]
  );

  const startJob = useCallback(
    async (input: ScoutJobCreateInput) => {
      setIsSubmitting(true);
      try {
        const { jobId, reused } = await createScoutJob(input);
        if (reused) toast.success("Zone déjà couverte — résultats réutilisés.");

        setMissionParam(jobId);
        setActiveJobId(jobId);
        setProgress({ step: 0, total: 1, found: 0, message: "En attente dans la file..." });

        await queryClient.fetchQuery({
          queryKey: queryKeys.scout.job(jobId),
          queryFn: () => getScoutJob(jobId),
        });
        connectToJob(jobId, true);
        void loadJobs();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Échec du lancement.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [connectToJob, loadJobs, queryClient]
  );

  const removeJob = useCallback(
    async (jobId: number) => {
      try {
        await deleteScoutJob(jobId);
        queryClient.setQueryData<ScoutJob[]>(queryKeys.scout.jobs, (current) =>
          (current ?? []).filter((job) => job.id !== jobId)
        );

        if (activeJobId === jobId) {
          closeStream();
          setActiveJobId(null);
          setProgress(null);
          setMissionParam(null);
          queryClient.removeQueries({ queryKey: queryKeys.scout.job(jobId) });
        }

        toast.success("Mission supprimée.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Suppression impossible.");
      }
    },
    [activeJobId, closeStream, queryClient]
  );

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
