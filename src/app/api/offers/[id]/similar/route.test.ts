import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSimilarOffers, checkRateLimit } = vi.hoisted(() => ({
  getSimilarOffers: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/server/offers/repository", () => ({ getSimilarOffers }));
vi.mock("@/lib/server/rateLimit", () => ({ checkRateLimit }));

import { GET } from "./route";

function request(id: string) {
  return GET(new Request(`http://localhost/api/offers/${id}/similar`), {
    params: Promise.resolve({ id }),
  });
}

describe("similar offers route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimit.mockResolvedValue({ allowed: true });
    getSimilarOffers.mockResolvedValue([
      {
        id: "2",
        title: "Peintre",
        location: "Namur",
        contractType: "CDI",
        url: "https://example.test/2",
        source: "forem",
      },
    ]);
  });

  it("returns the similar offers", async () => {
    const response = await request("1");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      jobs: [{ id: "2", title: "Peintre" }],
    });
    expect(getSimilarOffers).toHaveBeenCalledWith("1", 3);
  });

  it("rejects an invalid offer id", async () => {
    const response = await request("abc");

    expect(response.status).toBe(400);
    expect(getSimilarOffers).not.toHaveBeenCalled();
  });

  it("rate limits", async () => {
    checkRateLimit.mockResolvedValueOnce({ allowed: false });

    const response = await request("1");

    expect(response.status).toBe(429);
  });

  it("returns 503 when the mirror fails", async () => {
    getSimilarOffers.mockRejectedValueOnce(new Error("db down"));

    const response = await request("1");

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "Offres similaires indisponibles.",
    });
  });
});
