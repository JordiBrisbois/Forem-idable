import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getCurrentUser, checkRateLimit } = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({ getCurrentUser }));
vi.mock("@/lib/server/rateLimit", () => ({ checkRateLimit }));
vi.mock("@/config/runtime.server", () => ({
  serverConfig: {
    adzuna: { enabled: false, appId: "", appKey: "", country: "be" },
  },
}));

import { POST } from "./route";

function post(body: unknown = { keywords: ["dev"] }) {
  return POST(
    new NextRequest("https://app.example.test/api/providers/adzuna/search", {
      method: "POST",
      headers: {
        origin: "https://app.example.test",
        "content-type": "application/json",
        "x-request-id": "req-adzuna-1",
      },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/providers/adzuna/search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUser.mockResolvedValue({
      id: 7,
      role: "user",
      email: "user@example.test",
      mfaMethod: "password",
    });
    checkRateLimit.mockResolvedValue({ allowed: true });
  });

  it("rejects anonymous callers through the session wrapper", async () => {
    getCurrentUser.mockResolvedValueOnce(null);

    const response = await post();

    expect(response.status).toBe(401);
    expect(response.headers.get("x-request-id")).toBe("req-adzuna-1");
  });

  it("returns the disabled shape when Adzuna is not configured", async () => {
    const response = await post();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ jobs: [], total: 0, enabled: false });
    expect(checkRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "adzuna-search", identifier: "user:7" }),
    );
  });

  it("rate limits per user before calling the provider", async () => {
    checkRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterMs: 1000 });

    const response = await post();

    expect(response.status).toBe(429);
  });
});
