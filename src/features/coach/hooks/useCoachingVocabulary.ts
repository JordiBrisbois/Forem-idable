"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { queryKeys } from "@/lib/queryKeys";

export interface CoachingStage {
  key: string;
  label: string;
  position: number;
}

export interface CoachingVocabulary {
  participant: string;
  participantPlural: string;
  coach: string;
  coachPlural: string;
  cohort: string;
  cohortPlural: string;
  program: string;
}

const DEFAULT_VOCABULARY: CoachingVocabulary = {
  participant: "Participant",
  participantPlural: "Participants",
  coach: "Coach",
  coachPlural: "Coachs",
  cohort: "Cohorte",
  cohortPlural: "Cohortes",
  program: "Programme",
};

interface CoachingSettingsResponse {
  name?: string;
  vocabulary?: Partial<CoachingVocabulary>;
  stages?: CoachingStage[];
}

export function useCoachingVocabulary() {
  const query = useQuery({
    queryKey: queryKeys.coachingSettings,
    queryFn: async (): Promise<CoachingSettingsResponse | null> => {
      const response = await fetch("/api/coaching/settings", { cache: "no-store" });
      if (!response.ok) {
        return null;
      }
      return (await response.json()) as CoachingSettingsResponse;
    },
  });

  return useMemo(() => {
    const data = query.data;

    return {
      name: data?.name || "Coaching",
      vocabulary: { ...DEFAULT_VOCABULARY, ...data?.vocabulary },
      stages: data?.stages ?? [],
    };
  }, [query.data]);
}
