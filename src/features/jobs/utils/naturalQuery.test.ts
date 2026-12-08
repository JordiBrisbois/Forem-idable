import { describe, expect, it } from "vitest";
import { parseNaturalQuery } from "./naturalQuery";

describe("parseNaturalQuery", () => {
  it("extracts a contract and keeps the location as a keyword", () => {
    const parsed = parseNaturalQuery(["développeur", "à", "Namur", "en", "CDI"]);

    // The server's full-text search matches place names, so "namur" stays a
    // keyword instead of being resolved into a client-side location filter.
    expect(parsed.keywords).toEqual(["développeur", "Namur"]);
    expect(parsed.contractTypes).toEqual(["CDI"]);
  });

  it("accepts aliases and removes stop words", () => {
    const parsed = parseNaturalQuery(["chauffeur", "temps", "plein", "interim"]);

    expect(parsed.keywords).toEqual(["chauffeur", "temps", "plein"]);
    expect(parsed.contractTypes).toEqual(["INTERIM"]);
  });

  it("keeps unknown tokens as keywords", () => {
    const parsed = parseNaturalQuery(["react", "paris"]);

    expect(parsed.keywords).toEqual(["react", "paris"]);
    expect(parsed.contractTypes).toHaveLength(0);
  });

  it("does not duplicate a repeated contract alias", () => {
    const parsed = parseNaturalQuery(["cdi", "cdi"]);

    expect(parsed.contractTypes).toEqual(["CDI"]);
  });
});
