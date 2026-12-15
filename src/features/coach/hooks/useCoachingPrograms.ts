"use client";

import { useQuery } from "@tanstack/react-query";
import { get } from "@/lib/api/client";
import { queryKeys } from "@/lib/queryKeys";

export interface CoachingProgramOption {
  id: number;
  name: string;
}

export function useCoachingPrograms(enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.coachingPrograms,
    queryFn: async (): Promise<CoachingProgramOption[]> => {
      try {
        const { data } = await get<{ programs?: CoachingProgramOption[] }>(
          "/api/coaching/programs",
          { cache: "no-store" },
        );
        return data.programs ?? [];
      } catch {
        return [];
      }
    },
    enabled,
  });

  return { programs: query.data ?? [] };
}
