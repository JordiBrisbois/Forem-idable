import { describe, expect, it } from "vitest";
import {
  similarityScore,
  titleTokens,
  tokenContainment,
  type SimilarityOffer,
} from "./similarity";

function offer(overrides: Partial<SimilarityOffer> = {}): SimilarityOffer {
  return {
    title: "Mécanicien poids lourds (H/F/X)",
    metier: "Mécanique automobile et entretien de véhicules",
    sectors: ["mecanique"],
    region: "Belgique, Province de Namur, RÉGION WALLONNE",
    contractType: "CDI",
    postalCodes: ["5000"],
    ...overrides,
  };
}

describe("similarity tokens", () => {
  it("strips accents, gender markers and short words", () => {
    expect(titleTokens("Mécanicien poids lourds (H/F/X)")).toEqual([
      "mecani",
      "poids",
      "lourds",
    ]);
  });

  it("matches a stem even when the wording differs", () => {
    expect(tokenContainment(titleTokens("Cuisinier"), titleTokens("Commis de cuisine"))).toBe(1);
    expect(tokenContainment(titleTokens("Limeur"), titleTokens("Cuisinier"))).toBe(0);
  });
});

describe("similarity score", () => {
  it("accepts an offer sharing the job family", () => {
    const score = similarityScore(
      offer(),
      offer({ title: "Ouvrier(ère) mécanicien(ne) (H/F/X)", sectors: [] })
    );

    expect(score).not.toBeNull();
    expect(score).toBeGreaterThan(5);
  });

  it("accepts an offer with the same métier", () => {
    const score = similarityScore(
      offer({ title: "Cuisinier", metier: "Personnel de cuisine", sectors: [] }),
      offer({ title: "Commis de cuisine", metier: "Personnel de cuisine", sectors: [] })
    );

    expect(score).not.toBeNull();
  });

  it("rejects unrelated titles, even in the same province", () => {
    expect(
      similarityScore(
        offer({ title: "Cuisinier", sectors: [], metier: null }),
        offer({ title: "Vendeur boulangerie", sectors: [], metier: null })
      )
    ).toBeNull();
  });

  it("rejects a single shared broad sector", () => {
    expect(
      similarityScore(
        offer({
          title: "Cuisinier",
          sectors: ["activites liees a l emploi"],
          metier: null,
        }),
        offer({
          title: "Développeur web",
          sectors: ["activites liees a l emploi"],
          metier: null,
        })
      )
    ).toBeNull();
  });
});
describe("similarity with generic words", () => {
  it("does not match on a generic title word alone", () => {
    expect(
      similarityScore(
        offer({
          title: "Spécialiste Curage / Hydrocurage (H/F/X)",
          metier: "Curage",
          sectors: ["construction"],
        }),
        offer({
          title: "Consolidation specialist - Liège (H/F/X)",
          metier: "Finance",
          sectors: ["construction"],
        })
      )
    ).toBeNull();
  });
});
describe("single-word titles", () => {
  it("needs a corroborating métier instead of a shared product word", () => {
    expect(
      similarityScore(
        offer({ title: "Cuisinier", metier: "Personnel de cuisine", sectors: [] }),
        offer({ title: "Monteur(se) de cuisines", metier: "Montage d'agencements", sectors: [] })
      )
    ).toBeNull();

    expect(
      similarityScore(
        offer({ title: "Cuisinier", metier: "Personnel de cuisine", sectors: [] }),
        offer({ title: "Commis de cuisine", metier: "Personnel de cuisine", sectors: [] })
      )
    ).not.toBeNull();
  });
});
describe("job levels are not domains", () => {
  it("does not match a front-of-house commis with a kitchen commis", () => {
    expect(
      similarityScore(
        offer({ title: "Commis de cuisine", metier: "Personnel de cuisine", sectors: [] }),
        offer({ title: "Commis de salle", metier: "Personnel de salle", sectors: [] })
      )
    ).toBeNull();
  });
});