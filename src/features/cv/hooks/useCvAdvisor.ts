"use client";

import { useCallback, useEffect, useState } from "react";
import { deleteCv, getCvStatus, requestCvAdvice, uploadCv } from "../api";
import type { CvAdviceResponse, CvStatus } from "../types";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

export function useCvAdvisor(offerId: string, enabled: boolean) {
  const [status, setStatus] = useState<CvStatus | null>(null);
  const [advice, setAdvice] = useState<CvAdviceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const loadStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    setError(null);
    try {
      setStatus(await getCvStatus());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled || status) return;
    // Status is fetched asynchronously when the panel opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadStatus();
  }, [enabled, loadStatus, status]);

  const upload = useCallback(
    async (file: File, consent: boolean) => {
      setIsUploading(true);
      setError(null);
      try {
        const next = await uploadCv(file, consent);
        setStatus(next);
        setAdvice(null);
        return true;
      } catch (uploadError) {
        setError(errorMessage(uploadError));
        return false;
      } finally {
        setIsUploading(false);
      }
    },
    []
  );

  const remove = useCallback(async () => {
    setError(null);
    try {
      await deleteCv();
      setStatus((current) =>
        current ? { ...current, profile: null } : current
      );
      setAdvice(null);
      return true;
    } catch (removeError) {
      setError(errorMessage(removeError));
      return false;
    }
  }, []);

  const analyze = useCallback(
    async (includeLetter: boolean) => {
      setIsAnalyzing(true);
      setError(null);
      try {
        const result = await requestCvAdvice(offerId, includeLetter);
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
    [offerId]
  );

  return {
    status,
    advice,
    error,
    isLoadingStatus,
    isUploading,
    isAnalyzing,
    loadStatus,
    upload,
    remove,
    analyze,
    clearAdvice: () => setAdvice(null),
  };
}
