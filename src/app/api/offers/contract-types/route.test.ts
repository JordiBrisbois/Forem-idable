import { beforeEach, describe, expect, it, vi } from "vitest";

const { countOffersByContractType } = vi.hoisted(() => ({
  countOffersByContractType: vi.fn(),
}));

vi.mock("@/lib/server/offers/repository", () => ({ countOffersByContractType }));

vi.mock("@/lib/server/rateLimit", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true })),
}));

import { GET } from "./route";

function request() {
  return new Request("https://app.test/api/offers/contract-types");
}

describe("GET /api/offers/contract-types", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("labels the counts read from the mirror", async () => {
    countOffersByContractType.mockResolvedValue([
      { type: "CDI", count: 12 },
      { type: "STAGE", count: 3 },
    ]);

    const response = await GET(request());
    const body = (await response.json()) as {
      types: Array<{ type: string; label: string; count: number }>;
    };

    expect(body.types).toEqual([
      { type: "CDI", label: "CDI", count: 12 },
      { type: "STAGE", label: "Stage", count: 3 },
    ]);
    expect(response.headers.get("x-offers-source")).toBe("mirror");
  });

  it("returns 503 when the mirror is unreachable", async () => {
    countOffersByContractType.mockRejectedValue(new Error("db down"));

    const response = await GET(request());

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "Types de contrats indisponibles.",
    });
  });

  it("returns 429 when rate limited, without touching the database", async () => {
    const { checkRateLimit } = await import("@/lib/server/rateLimit");
    vi.mocked(checkRateLimit).mockResolvedValueOnce({ allowed: false } as never);

    const response = await GET(request());

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toEqual({ error: "Trop de requêtes." });
    expect(countOffersByContractType).not.toHaveBeenCalled();
  });
});
