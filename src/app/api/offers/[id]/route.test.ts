import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getOfferDetail, getOfferJob, checkRateLimit } = vi.hoisted(() => ({
  getOfferDetail: vi.fn(),
  getOfferJob: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/server/offers/detailService", () => ({ getOfferDetail }));
vi.mock("@/lib/server/offers/repository", () => ({ getOfferJob }));
vi.mock("@/lib/server/rateLimit", () => ({ checkRateLimit }));
vi.mock("@/lib/server/observability/sentry", () => ({
  captureServerException: vi.fn(),
}));

import { GET } from "./route";

function request(id: string) {
  return GET(
    new NextRequest(`https://app.example.test/api/offers/${id}`, {
      headers: { "x-request-id": "req-offer-1" },
    }),
    { params: Promise.resolve({ id }) },
  );
}

describe("GET /api/offers/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimit.mockResolvedValue({ allowed: true });
    getOfferJob.mockResolvedValue({ id: "123456", title: "Peintre" });
    getOfferDetail.mockResolvedValue({
      source: "forem",
      highlights: [],
      sections: [],
    });
  });

  it("returns the offer detail and job summary", async () => {
    const response = await request("123456");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      source: "forem",
      job: { id: "123456", title: "Peintre" },
    });
  });

  it("returns 503 instead of an empty 200 when the mirror fails", async () => {
    getOfferJob.mockRejectedValueOnce(new Error("db down"));

    const response = await request("123456");

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "Service d'offres indisponible.",
      reason: "unavailable",
    });
  });

  it("rejects an invalid offer id", async () => {
    const response = await request("abc");

    expect(response.status).toBe(400);
  });
});
