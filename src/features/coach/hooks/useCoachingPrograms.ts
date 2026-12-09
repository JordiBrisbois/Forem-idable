"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";

export interface CoachingProgramOption {
  id: number;
  name: string;
}

export function useCoachingPrograms(enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.coachingPrograms,
    queryFn: async (): Promise<CoachingProgramOption[]> => {
      const response = await fetch("/api/coaching/programs", { cache: "no-store" });
      if (!response.ok) {
        return [];
      }
      const data = (await response.json()) as { programs?: CoachingProgramOption[] };
      return data.programs ?? [];
    },
    enabled,
  });

  return { programs: query.data ?? [] };
}
