import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const validResult = {
  matchLevel: "strong",
  summary: "Très bon profil pour cette offre.",
  strengths: [{ label: "Java", evidence: "Expérience Java dans le CV" }],
  gaps: [],
  missingKeywords: ["Azure"],
  bulletRewrites: [{ before: "API Java", after: "API Java/Spring" }],
  advice: ["Mettre les projets cloud en avant"],
};

describe("CV AI analysis", () => {
  beforeEach(() => {
    vi.stubEnv("CV_AI_ENABLED", "1");
    vi.stubEnv("CV_AI_API_KEY", "test-key");
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("parses a structured response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: JSON.stringify(validResult) } }],
        }),
      }),
    );

    const { analyzeCvForOffer } = await import("./ai");
    const result = await analyzeCvForOffer({
      cvText: "Développeur Java",
      offerText: "Développeur Java backend",
      includeLetter: false,
    });

    expect(result.advice.matchLevel).toBe("strong");
    expect(result.advice.coverLetter).toBeUndefined();
  });

  it("extracts JSON wrapped in prose and a code fence", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: `Voici l'analyse :\n\`\`\`json\n${JSON.stringify(validResult)}\n\`\`\`\nBonne chance.`,
              },
            },
          ],
        }),
      }),
    );

    const { analyzeCvForOffer } = await import("./ai");
    const result = await analyzeCvForOffer({
      cvText: "Développeur Java",
      offerText: "Développeur Java backend",
      includeLetter: false,
    });

    expect(result.advice.summary).toContain("Très bon profil");
  });

  it("explains a truncated model answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ finish_reason: "length", message: { content: '{"matchLevel":"str' } }],
        }),
      }),
    );

    const { analyzeCvForOffer, CvAiError } = await import("./ai");

    await expect(
      analyzeCvForOffer({
        cvText: "Développeur Java",
        offerText: "Développeur Java backend",
        includeLetter: false,
      }),
    ).rejects.toThrow(/tronquée/i);
    await expect(
      analyzeCvForOffer({
        cvText: "Développeur Java",
        offerText: "Développeur Java backend",
        includeLetter: false,
      }),
    ).rejects.toBeInstanceOf(CvAiError);
  });

  it("rejects an invalid model answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: "pas du json" } }] }),
      }),
    );

    const { analyzeCvForOffer, CvAiError } = await import("./ai");

    await expect(
      analyzeCvForOffer({
        cvText: "Développeur Java",
        offerText: "Développeur Java backend",
        includeLetter: false,
      }),
    ).rejects.toBeInstanceOf(CvAiError);
  });
});
