import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDuplicateOffers } = vi.hoisted(() => ({ getDuplicateOffers: vi.fn() }));

vi.mock("@/lib/server/offers/repository", () => ({ getDuplicateOffers }));

vi.mock("@/lib/server/rateLimit", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true })),
}));

import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new Request("https://app.test/api/offers/duplicates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/offers/duplicates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDuplicateOffers.mockResolvedValue([{ id: "1" }]);
  });

  it("returns the offers in a group", async () => {
    const response = await post({ key: "a".repeat(32) });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ jobs: [{ id: "1" }] });
    expect(getDuplicateOffers).toHaveBeenCalledWith("a".repeat(32));
  });

  it("rejects a malformed key", async () => {
    for (const key of ["", "xyz", "a".repeat(31), "a".repeat(33)]) {
      const response = await post({ key });
      expect(response.status, key).toBe(400);
    }
    expect(getDuplicateOffers).not.toHaveBeenCalled();
  });
});
