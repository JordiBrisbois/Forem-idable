"use client";

import { useEffect, useState } from "react";

export interface CoachingProgramOption {
  id: number;
  name: string;
}

export function useCoachingPrograms(enabled = true) {
  const [programs, setPrograms] = useState<CoachingProgramOption[]>([]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    void fetch("/api/coaching/programs", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { programs?: CoachingProgramOption[] } | null) => {
        if (cancelled) return;
        setPrograms(data?.programs ?? []);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { programs };
}
