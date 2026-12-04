import { describe, expect, it } from "vitest";
import { conceptsForToken, expandSearchToken, JOB_FAMILIES, ROLE_CONCEPTS } from "./taxonomy";

describe("job taxonomy", () => {
  it("widens a broad family query to related job titles", () => {
    const expanded = expandSearchToken("informatique");

    expect(expanded.terms).toContain("developpeur");
    expect(expanded.terms).toContain("technicien reseau");
    expect(expanded.terms).toContain("data analyst");
    expect(expanded.terms).toContain("cybersecurite");
    expect(expanded.conceptIds).toContain("informatique");
    // French stemming merges "développeuse" and "développement" into the same
    // lexeme, which pulled R&D jobs into the IT umbrella.
    expect(expanded.terms).not.toContain("developpeuse");
  });

  it("keeps a narrow role query narrow", () => {
    const expanded = expandSearchToken("react");

    expect(expanded.terms).toContain("react");
    expect(expanded.terms).not.toContain("infirmier");
    expect(expanded.terms).not.toContain("serveur");
    expect(expanded.conceptIds).toEqual([]);
  });

  it("uses the role lexicon for a role trigger", () => {
    const expanded = expandSearchToken("developpeur");

    expect(expanded.terms).toContain("programmeur");
    expect(expanded.terms).toContain("frontend");
    expect(expanded.terms).not.toContain("infirmier");
    expect(expanded.terms).not.toContain("serveur");
    expect(expanded.conceptIds).toContain("developpement");
  });

  it("expands a manual-trades umbrella", () => {
    const expanded = expandSearchToken("manuel");

    expect(expanded.terms).toContain("macon");
    expect(expanded.terms).toContain("chauffeur");
    expect(expanded.terms).toContain("soudeur");
    expect(expanded.terms).not.toContain("infirmier");
    expect(expanded.terms).not.toContain("serveur");
  });

  it("normalises accents and ignores stop words", () => {
    expect(expandSearchToken("développeur").terms).toContain("developpeur");
    expect(expandSearchToken("pour").terms).toEqual([]);
    expect(expandSearchToken("de").terms).toEqual([]);
  });

  it("has a concept for every trigger and no empty terms", () => {
    for (const concept of [...JOB_FAMILIES, ...ROLE_CONCEPTS]) {
      expect(concept.terms.length + (concept.includes?.length ?? 0)).toBeGreaterThan(0);
      expect(conceptsForToken(concept.triggers[0] ?? "")).toContain(concept);
    }
  });
});
