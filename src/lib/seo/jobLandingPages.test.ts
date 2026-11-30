import { describe, expect, it } from "vitest";
import {
  cityLabelFromSlug,
  citySlugFromName,
  familyFromSlug,
  familyToSlug,
} from "./jobLandingPages";

describe("SEO landing pages", () => {
  it("maps family slugs to the taxonomy", () => {
    const family = familyFromSlug("informatique");

    expect(family?.label).toContain("Informatique");
    expect(family && familyToSlug(family)).toBe("informatique");
    expect(familyFromSlug("unknown-trade")).toBeNull();
  });

  it("round-trips a city name through its slug", () => {
    const slug = citySlugFromName("Liège");

    expect(slug).toBe("liege");
    expect(cityLabelFromSlug(slug)).toBe("Liege");
    expect(cityLabelFromSlug("saint-gilles")).toBe("Saint Gilles");
  });
});
