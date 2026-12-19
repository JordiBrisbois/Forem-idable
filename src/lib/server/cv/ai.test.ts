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

  it("sends a fresh CommandCode-Session-Id header per analysis", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(validResult) } }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { analyzeCvForOffer } = await import("./ai");
    const input = {
      cvText: "Développeur Java",
      offerText: "Développeur Java backend",
      includeLetter: false,
    };
    await analyzeCvForOffer(input);
    await analyzeCvForOffer(input);

    const ids = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit;
      return (init.headers as Record<string, string>)["CommandCode-Session-Id"];
    });

    expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect(ids[1]).not.toBe(ids[0]);
  });

  it("uses a configured CV_AI_SESSION_ID when provided", async () => {
    vi.stubEnv("CV_AI_SESSION_ID", "cv-review-session-1");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(validResult) } }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { analyzeCvForOffer } = await import("./ai");
    await analyzeCvForOffer({
      cvText: "Développeur Java",
      offerText: "Développeur Java backend",
      includeLetter: false,
    });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>)["CommandCode-Session-Id"]).toBe(
      "cv-review-session-1",
    );
  });

  it("reuses the same session ID when retrying without JSON mode", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 400 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: JSON.stringify(validResult) } }],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const { analyzeCvForOffer } = await import("./ai");
    await analyzeCvForOffer({
      cvText: "Développeur Java",
      offerText: "Développeur Java backend",
      includeLetter: false,
    });

    const ids = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit;
      return (init.headers as Record<string, string>)["CommandCode-Session-Id"];
    });

    expect(ids).toHaveLength(2);
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBe(ids[0]);
  });
});
