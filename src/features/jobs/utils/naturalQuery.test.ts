import { describe, expect, it } from "vitest";
import { parseNaturalQuery } from "./naturalQuery";

describe("parseNaturalQuery", () => {
  it("extracts a contract and a location from the keywords", () => {
    const parsed = parseNaturalQuery(["développeur", "à", "Namur", "en", "CDI"]);

    expect(parsed.keywords).toEqual(["développeur"]);
    expect(parsed.contractTypes).toEqual(["CDI"]);
    expect(parsed.locations.map((location) => location.name)).toContain("Namur");
  });

  it("accepts aliases and removes stop words", () => {
    const parsed = parseNaturalQuery(["chauffeur", "temps", "plein", "interim"]);

    expect(parsed.keywords).toEqual(["chauffeur", "temps", "plein"]);
    expect(parsed.contractTypes).toEqual(["INTERIM"]);
  });

  it("keeps unknown tokens as keywords", () => {
    const parsed = parseNaturalQuery(["react", "paris"]);

    expect(parsed.keywords).toEqual(["react", "paris"]);
    expect(parsed.locations).toHaveLength(0);
  });

  it("does not duplicate an explicit selection", () => {
    const parsed = parseNaturalQuery(["namur", "namur"]);

    expect(parsed.locations).toHaveLength(1);
  });
});
