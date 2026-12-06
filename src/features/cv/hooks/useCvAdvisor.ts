"use client";

import { useCallback, useEffect, useState } from "react";
import {
  deleteCv,
  getCvStatus,
  makeCvDefault,
  requestCvAdvice,
  uploadCv,
} from "../api";
import type { CvAdviceResponse, CvStatus } from "../types";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

export function useCvAdvisor(offerId: string, enabled: boolean) {
  const [status, setStatus] = useState<CvStatus | null>(null);
  const [selectedProfileId, setSelectedProfileIdState] = useState<number | null>(null);
  const [advice, setAdvice] = useState<CvAdviceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const applyStatus = useCallback((next: CvStatus) => {
    setStatus(next);
    setSelectedProfileIdState((current) => {
      if (current && next.profiles.some((profile) => profile.id === current)) {
        return current;
      }
      return next.defaultProfileId ?? next.profiles[0]?.id ?? null;
    });
  }, []);

  const loadStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    setError(null);
    try {
      applyStatus(await getCvStatus());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoadingStatus(false);
    }
  }, [applyStatus]);

  useEffect(() => {
    if (!enabled || status) return;
    // Status is fetched asynchronously when the panel opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadStatus();
  }, [enabled, loadStatus, status]);

  const upload = useCallback(
    async (file: File, consent: boolean, label: string) => {
      setIsUploading(true);
      setError(null);
      try {
        const next = await uploadCv(file, consent, label);
        applyStatus(next);
        setSelectedProfileIdState(next.profiles.at(-1)?.id ?? next.defaultProfileId ?? null);
        setAdvice(null);
        return true;
      } catch (uploadError) {
        setError(errorMessage(uploadError));
        return false;
      } finally {
        setIsUploading(false);
      }
    },
    [applyStatus]
  );

  const remove = useCallback(
    async (profileId: number) => {
      setError(null);
      try {
        applyStatus(await deleteCv(profileId));
        setAdvice(null);
        return true;
      } catch (removeError) {
        setError(errorMessage(removeError));
        return false;
      }
    },
    [applyStatus]
  );

  const makeDefault = useCallback(
    async (profileId: number) => {
      setError(null);
      try {
        applyStatus(await makeCvDefault(profileId));
        return true;
      } catch (defaultError) {
        setError(errorMessage(defaultError));
        return false;
      }
    },
    [applyStatus]
  );

  const analyze = useCallback(
    async (includeLetter: boolean) => {
      setIsAnalyzing(true);
      setError(null);
      try {
        const result = await requestCvAdvice(
          offerId,
          includeLetter,
          selectedProfileId ?? undefined
        );
        setAdvice(result);
        setStatus((current) =>
          current ? { ...current, quota: result.quota } : current
        );
        return true;
      } catch (analyzeError) {
        setError(errorMessage(analyzeError));
        return false;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [offerId, selectedProfileId]
  );

  const selectProfile = useCallback((profileId: number) => {
    setSelectedProfileIdState(profileId);
    setAdvice(null);
  }, []);

  return {
    status,
    selectedProfileId,
    advice,
    error,
    isLoadingStatus,
    isUploading,
    isAnalyzing,
    loadStatus,
    upload,
    remove,
    makeDefault,
    analyze,
    selectProfile,
    clearAdvice: () => setAdvice(null),
  };
}
