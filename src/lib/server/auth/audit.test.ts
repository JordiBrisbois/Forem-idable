import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockRecordAuditEvent = vi.fn<(...args: unknown[]) => Promise<void>>();

vi.mock("@/lib/server/auditLog", () => ({
  recordAuditEvent: (...args: unknown[]) => mockRecordAuditEvent(...args),
}));

import { recordAuthEvent } from "./audit";

const ORIGINAL_AUDIT_SECRET = process.env.AUDIT_HASH_SECRET;

describe("recordAuthEvent", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    process.env.AUDIT_HASH_SECRET = "test-audit-secret";
    mockRecordAuditEvent.mockReset();
    mockRecordAuditEvent.mockResolvedValue(undefined);
    logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    logSpy.mockRestore();
    if (ORIGINAL_AUDIT_SECRET === undefined) delete process.env.AUDIT_HASH_SECRET;
    else process.env.AUDIT_HASH_SECRET = ORIGINAL_AUDIT_SECRET;
  });

  it("hashes the IP in operational logs while keeping it in the durable audit trail", async () => {
    const request = new Request("https://app.example.test/api/auth/login", {
      headers: {
        "x-forwarded-for": "203.0.113.7, 10.0.0.1",
        "user-agent": "TestAgent/1.0",
      },
    });

    await recordAuthEvent({
      action: "auth_login_failed",
      request,
      meta: { reason: "invalid_credentials" },
    });

    const line = JSON.parse(String(logSpy.mock.calls[0]?.[0])) as Record<string, unknown>;
    const meta = line.meta as Record<string, unknown>;
    expect(meta.ipHash).toMatch(/^[0-9a-f]{16}$/);
    expect(meta).not.toHaveProperty("ip");
    const rawLog = JSON.stringify(line);
    expect(rawLog).not.toContain("203.0.113.7");
    expect(rawLog).not.toContain("TestAgent/1.0");

    expect(mockRecordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "auth_login_failed",
        payload: expect.objectContaining({
          ip: "203.0.113.7",
          userAgent: "TestAgent/1.0",
          reason: "invalid_credentials",
        }),
      }),
    );
  });
});
