"use client";

import { useEffect, useState } from "react";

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

export function useCoachingVocabulary() {
  const [vocabulary, setVocabulary] = useState<CoachingVocabulary>(DEFAULT_VOCABULARY);
  const [name, setName] = useState("Coaching");

  useEffect(() => {
    void fetch("/api/coaching/settings", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { name?: string; vocabulary?: Partial<CoachingVocabulary> } | null) => {
        if (!data) return;
        if (data.name) setName(data.name);
        setVocabulary({ ...DEFAULT_VOCABULARY, ...data.vocabulary });
      })
      .catch(() => undefined);
  }, []);

  return { name, vocabulary };
}
