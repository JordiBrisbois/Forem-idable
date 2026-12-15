import { describe, expect, it } from "vitest";
import {
  buildStatsQuery,
  hasStatsFilters,
  parseStatsFilters,
  statsFiltersKey,
  EMPTY_STATS_FILTERS,
} from "./filters";

function params(values: Record<string, string>) {
  const search = new URLSearchParams(values);
  return { get: (key: string) => search.get(key) };
}

describe("statistics filters", () => {
  it("parses contracts, exclusion mode and a known region", () => {
    const filters = parseStatsFilters(
      params({ contrat: "CDI, STAGE", mode: "exclude", region: "Wallonie" }),
    );

    expect(filters).toEqual({
      contracts: ["CDI", "STAGE"],
      excludeContracts: true,
      region: "Wallonie",
    });
  });

  it("ignores an unknown region and empty values", () => {
    const filters = parseStatsFilters(params({ contrat: "", region: "Mars" }));

    expect(filters).toEqual(EMPTY_STATS_FILTERS);
    expect(hasStatsFilters(filters)).toBe(false);
  });

  it("builds a stable key independent of the contract order", () => {
    const a = { contracts: ["CDI", "STAGE"], excludeContracts: false, region: null };
    const b = { contracts: ["STAGE", "CDI"], excludeContracts: false, region: null };

    expect(statsFiltersKey(a)).toBe(statsFiltersKey(b));
    expect(statsFiltersKey(EMPTY_STATS_FILTERS)).toBe("all");
  });

  it("keeps unrelated params and clears removed filters", () => {
    const current = new URLSearchParams("utm=x&contrat=CDI&region=Wallonie&mode=exclude");
    const query = buildStatsQuery(current, {
      contracts: [],
      excludeContracts: false,
      region: "Flandre",
    });
    const result = new URLSearchParams(query);

    expect(result.get("utm")).toBe("x");
    expect(result.get("contrat")).toBeNull();
    expect(result.get("mode")).toBeNull();
    expect(result.get("region")).toBe("Flandre");
  });
});
