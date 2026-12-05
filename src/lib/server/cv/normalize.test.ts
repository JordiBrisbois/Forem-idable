import { describe, expect, it } from "vitest";
import { normalizeCvAdvice } from "./normalize";

describe("normalizeCvAdvice", () => {
  it("accepts French keys and string lists", () => {
    const value = normalizeCvAdvice({
      correspondance: "bonne",
      synthese: "Bon profil.",
      points_forts: ["Java", { competence: "Spring", justification: "Projet Spring" }],
      ecarts: [{ competence: "Azure", conseil: "Ajouter une expérience cloud" }],
      mots_cles_manquants: ["Azure", "CI/CD"],
      puces: [{ avant: "API Java", apres: "API Java/Spring" }],
      conseils: ["Mettre les projets récents en avant"],
      lettre: "Bonjour, je vous adresse ma candidature.",
    });

    expect(value.matchLevel).toBe("strong");
    expect(value.summary).toBe("Bon profil.");
    expect(value.strengths[0]).toEqual({ label: "Java", evidence: "" });
    expect(value.strengths[1]).toMatchObject({ label: "Spring" });
    expect(value.gaps[0]).toMatchObject({ label: "Azure" });
    expect(value.missingKeywords).toEqual(["Azure", "CI/CD"]);
    expect(value.bulletRewrites[0].after).toBe("API Java/Spring");
    expect(value.coverLetter).toContain("candidature");
  });

  it("removes AI-style em dashes from generated text", () => {
    const value = normalizeCvAdvice({
      summary: "Un profil solide — mais encore junior.",
      strengths: [{ label: "Docker — CI/CD", evidence: "Projet" }],
    });

    expect(value.summary).not.toContain("—");
    expect(value.strengths[0].label).not.toContain("—");
  });

  it("falls back to a safe summary and level", () => {
    const value = normalizeCvAdvice({});

    expect(value.matchLevel).toBe("partial");
    expect(value.summary.length).toBeGreaterThan(10);
    expect(value.strengths).toEqual([]);
  });
});
