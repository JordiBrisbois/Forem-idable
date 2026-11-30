import { describe, expect, it } from "vitest";
import { isCompanyStale } from "./freshness";

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

describe("Scout company freshness", () => {
  it("is fresh when the OSM profile and contacts are recent", () => {
    expect(isCompanyStale(daysAgo(2), daysAgo(10))).toBe(false);
  });

  it("is stale after 30 days without an OSM refresh", () => {
    expect(isCompanyStale(daysAgo(31), daysAgo(2))).toBe(true);
  });

  it("is stale when the latest contact is older than 90 days", () => {
    expect(isCompanyStale(daysAgo(2), daysAgo(91))).toBe(true);
  });

  it("treats an unknown company date as stale", () => {
    expect(isCompanyStale(null, daysAgo(1))).toBe(true);
  });
});
