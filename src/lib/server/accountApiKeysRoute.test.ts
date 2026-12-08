import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { mockRequireCoachAccess, mockCreateApiKey } = vi.hoisted(() => ({
  mockRequireCoachAccess: vi.fn(),
  mockCreateApiKey: vi.fn(),
}));

// Only the access/data boundaries are mocked. The wrapper under test uses the
// real MFA gate, CSRF check and Zod validation so this exercises the route as
// it is actually deployed.
vi.mock("@/lib/server/auth", () => ({ getCurrentUser: vi.fn() }));

vi.mock("@/lib/server/coach", () => ({
  requireCoachAccess: () => mockRequireCoachAccess(),
  requireAdminAccess: vi.fn(),
}));

vi.mock("@/lib/server/externalApiRoute", () => ({ requireExternalApiAccess: vi.fn() }));

vi.mock("@/lib/server/apiKeys", () => ({
  createApiKey: (...args: unknown[]) => mockCreateApiKey(...args),
  listApiKeysForUser: vi.fn(),
}));

import { POST } from "@/app/api/account/api-keys/route";

const ORIGIN = "https://app.example.test";

const coach = {
  id: 7,
  email: "coach@example.test",
  firstName: "Co",
  lastName: "Ach",
  role: "coach" as const,
  twoFactorEnabled: true,
  hasPasskey: false,
};

function postRequest(body: unknown) {
  return new NextRequest(`${ORIGIN}/api/account/api-keys`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/account/api-keys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // The global test setup disables the staff MFA gate; re-enable it here so the
    // test proves the route itself is protected.
    vi.stubEnv("AUTH_DISABLE_2FA_ENFORCEMENT", "");
    vi.stubEnv("APP_BASE_URL", ORIGIN);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects a coach whose session did not satisfy the second factor", async () => {
    mockRequireCoachAccess.mockResolvedValue({ ...coach, mfaMethod: "password" });

    const response = await POST(postRequest({ name: "CI key" }));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ error: "2FA_REQUIRED" });
    expect(mockCreateApiKey).not.toHaveBeenCalled();
  });

  it("lets a coach who satisfied the second factor create a key", async () => {
    mockRequireCoachAccess.mockResolvedValue({ ...coach, mfaMethod: "totp" });
    mockCreateApiKey.mockResolvedValue({ apiKey: { id: 1 }, plainTextKey: "secret" });

    const response = await POST(postRequest({ name: "CI key" }));

    expect(response.status).toBe(200);
    expect(mockCreateApiKey).toHaveBeenCalledWith(7, "CI key", undefined);
  });
});
