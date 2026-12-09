export const SEARCH_GOALS = ["internship", "job"] as const;

export type SearchGoal = (typeof SEARCH_GOALS)[number];

export const SEARCH_GOAL_LABELS: Record<SearchGoal, string> = {
  internship: "Stage",
  job: "Emploi",
};

export function isSearchGoal(value: unknown): value is SearchGoal {
  return typeof value === "string" && (SEARCH_GOALS as readonly string[]).includes(value);
}
