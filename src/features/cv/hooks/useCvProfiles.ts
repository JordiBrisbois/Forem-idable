"use client";

import { useCallback, useEffect, useState } from "react";
import {
  deleteCv,
  getCvStatus,
  makeCvDefault,
  renameCv,
  uploadCv,
} from "../api";
import type { CvStatus } from "../types";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

/** Account-side CV manager: list, upload, rename, default and delete. */
export function useCvProfiles(enabled: boolean) {
  const [status, setStatus] = useState<CvStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setStatus(await getCvStatus());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled || status) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [enabled, load, status]);

  const upload = useCallback(async (file: File, label: string, consent: boolean) => {
    setIsUploading(true);
    setError(null);
    try {
      setStatus(await uploadCv(file, consent, label));
      return true;
    } catch (uploadError) {
      setError(errorMessage(uploadError));
      return false;
    } finally {
      setIsUploading(false);
    }
  }, []);

  const rename = useCallback(async (profileId: number, label: string) => {
    setError(null);
    try {
      setStatus(await renameCv(profileId, label));
      return true;
    } catch (renameError) {
      setError(errorMessage(renameError));
      return false;
    }
  }, []);

  const makeDefault = useCallback(async (profileId: number) => {
    setError(null);
    try {
      setStatus(await makeCvDefault(profileId));
      return true;
    } catch (defaultError) {
      setError(errorMessage(defaultError));
      return false;
    }
  }, []);

  const remove = useCallback(async (profileId: number) => {
    setError(null);
    try {
      setStatus(await deleteCv(profileId));
      return true;
    } catch (removeError) {
      setError(errorMessage(removeError));
      return false;
    }
  }, []);

  return {
    status,
    error,
    isLoading,
    isUploading,
    load,
    upload,
    rename,
    makeDefault,
    remove,
  };
}
