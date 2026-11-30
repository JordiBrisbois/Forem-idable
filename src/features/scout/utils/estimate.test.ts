import { describe, expect, it } from "vitest";
import { estimateScoutSeconds, formatScoutEstimate } from "./estimate";

describe("Scout estimate", () => {
  it("grows with categories and scraping", () => {
    const small = estimateScoutSeconds({ categories: 3, radiusMeters: 5000, scrapeEmails: false });
    const large = estimateScoutSeconds({ categories: 20, radiusMeters: 5000, scrapeEmails: false });
    const scraping = estimateScoutSeconds({
      categories: 20,
      radiusMeters: 5000,
      scrapeEmails: true,
    });

    expect(large).toBeGreaterThan(small);
    expect(scraping).toBeGreaterThan(large);
  });

  it("formats seconds and minutes", () => {
    expect(formatScoutEstimate(30)).toContain("s");
    expect(formatScoutEstimate(180)).toBe("≈ 3 min");
  });
});
