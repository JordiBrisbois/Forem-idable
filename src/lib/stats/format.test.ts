import { describe, expect, it } from "vitest";
import {
  formatLanguageLabel,
  formatSectorLabel,
  formatStatNumber,
  formatStatPercent,
  lastDays,
  sumPublished,
  toChartData,
  topEntries,
} from "./format";

describe("stat formatting", () => {
  it("formats numbers in French Belgian style and hides unknowns", () => {
    expect(formatStatNumber(24163)).toMatch(/24\s?163/);
    expect(formatStatNumber(null)).toBe("—");
    expect(formatStatNumber(undefined)).toBe("—");
  });

  it("formats shares with a comma and handles a zero total", () => {
    expect(formatStatPercent(1, 4)).toBe("25,0 %");
    expect(formatStatPercent(3, 0)).toBe("—");
    expect(formatStatPercent(3, null)).toBe("—");
  });

  it("ranks entries, drops empty labels and applies the limit", () => {
    const entries = topEntries(
      { cdi: 10, cdd: 30, autre: 0, "": 5, interim: 20 },
      2
    );

    expect(entries).toEqual([
      { key: "cdd", count: 30 },
      { key: "interim", count: 20 },
    ]);
  });

  it("breaks ties alphabetically so charts do not jitter", () => {
    const entries = topEntries({ b: 5, a: 5, c: 5 }, 3);

    expect(entries.map((entry) => entry.key)).toEqual(["a", "b", "c"]);
  });

  it("converts a record into chart data", () => {
    expect(toChartData({ namur: 12, liege: 20 }, 1)).toEqual([{ name: "liege", value: 20 }]);
  });

  it("restores readable language labels", () => {
    expect(formatLanguageLabel("francais")).toBe("Français");
    expect(formatLanguageLabel("neerlandais")).toBe("Néerlandais");
    expect(formatLanguageLabel("autre-langue")).toBe("Autre-langue");
  });

  it("restores accented sector labels from their stored key", () => {
    expect(formatSectorLabel("activites liees a l'emploi")).toBe(
      "Activités liées à l'emploi"
    );
    expect(formatSectorLabel("construction de batiments")).toBe("Construction de bâtiments");
    expect(formatSectorLabel("autres services personnels")).toBe("Autres services personnels");
    // An unknown sector still gets a readable, sentence-cased label.
    expect(formatSectorLabel("secteur inconnu")).toBe("Secteur inconnu");
  });

  it("keeps the last days of a series and sums publications", () => {
    const history = Array.from({ length: 10 }, (_, index) => ({
      day: `2026-11-${String(index + 1).padStart(2, "0")}`,
      newOffers: 1,
      publishedOffers: index,
      totalOffers: 100,
    }));

    expect(lastDays(history, 3)).toHaveLength(3);
    expect(sumPublished(history)).toBe(45);
  });
});
