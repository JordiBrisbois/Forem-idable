import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { resolveRequestId } from "@/lib/observability/requestId";
import {
  getHashedIp,
  logAccessEvent,
  logServerEvent,
  setCurrentRequestUserId,
  toLogRoute,
  withRequestContext,
} from "@/lib/server/observability";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("resolveRequestId", () => {
  it("preserves a valid identifier", () => {
    expect(resolveRequestId("req-test-123")).toBe("req-test-123");
    expect(resolveRequestId("  padded-id  ")).toBe("padded-id");
  });

  it("generates a UUID for absent or malformed values", () => {
    for (const invalid of [
      undefined,
      null,
      "",
      "   ",
      "not valid!",
      "a".repeat(200),
      "-leading-dash",
    ]) {
      expect(resolveRequestId(invalid)).toMatch(UUID_PATTERN);
    }
  });
});

describe("toLogRoute", () => {
  it("redacts known route param values", () => {
    expect(toLogRoute("/api/admin/users/42/plan", { userId: "42" })).toBe(
      "/api/admin/users/[param]/plan",
    );
    expect(
      toLogRoute("/api/calendar/subscriptions/frmcal_abc123secret", {
        token: "frmcal_abc123secret",
      }),
    ).toBe("/api/calendar/subscriptions/[param]");
  });

  it("redacts UUIDs, secret-looking and long opaque segments without params", () => {
    expect(toLogRoute("/api/x/550e8400-e29b-41d4-a716-446655440000/y")).toBe("/api/x/[param]/y");
    expect(toLogRoute("/api/calendar/subscriptions/frmcal_whatever")).toBe(
      "/api/calendar/subscriptions/[param]",
    );
    expect(toLogRoute(`/api/x/${"a".repeat(40)}`)).toBe("/api/x/[param]");
  });

  it("redacts catch-all segments and strips any query string", () => {
    expect(toLogRoute("/api/files/a/b/c", { path: ["a", "b", "c"] })).toBe(
      "/api/files/[param]/[param]/[param]",
    );
    expect(toLogRoute("/api/offers/search?q=secret&token=abc")).toBe("/api/offers/search");
  });

  it("leaves plain templates untouched", () => {
    expect(toLogRoute("/api/offers/status")).toBe("/api/offers/status");
    expect(toLogRoute("/api/coach/groups")).toBe("/api/coach/groups");
  });
});

describe("getHashedIp", () => {
  beforeEach(() => {
    process.env.AUDIT_HASH_SECRET = "test-audit-secret";
  });

  afterEach(() => {
    delete process.env.AUDIT_HASH_SECRET;
  });

  it("hashes stably and never returns the raw IP", () => {
    const hashed = getHashedIp("203.0.113.7");

    expect(hashed).toMatch(/^[0-9a-f]{16}$/);
    expect(hashed).not.toBe("203.0.113.7");
    expect(getHashedIp("203.0.113.7")).toBe(hashed);
    expect(getHashedIp("198.51.100.9")).not.toBe(hashed);
  });

  it("returns undefined for blank input or a missing secret", () => {
    expect(getHashedIp("")).toBeUndefined();
    expect(getHashedIp(null)).toBeUndefined();
    expect(getHashedIp(undefined)).toBeUndefined();

    delete process.env.AUDIT_HASH_SECRET;
    expect(getHashedIp("203.0.113.7")).toBeUndefined();
  });
});

describe("structured logging", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    process.env.AUDIT_HASH_SECRET = "test-audit-secret";
    delete process.env.SERVER_ACCESS_LOGS;
    logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    logSpy.mockRestore();
    delete process.env.AUDIT_HASH_SECRET;
    delete process.env.SERVER_ACCESS_LOGS;
  });

  function loggedLines() {
    const calls = logSpy.mock.calls as unknown[][];
    return calls
      .map((call: unknown[]) => String(call[0]))
      .map((line: string) => JSON.parse(line) as Record<string, unknown>);
  }

  it("logServerEvent emits ipHash and a redacted route, never the raw IP", async () => {
    const request = new NextRequest(
      "https://app.example.test/api/x/550e8400-e29b-41d4-a716-446655440000",
      {
        headers: {
          "x-request-id": "req-log-1",
          "x-forwarded-for": "203.0.113.7, 10.0.0.1",
          "user-agent": "vitest",
        },
      },
    );

    await withRequestContext(request, async () => {
      logServerEvent({ category: "test", action: "probe", level: "error" });
    });

    const [line] = loggedLines();
    expect(line).toMatchObject({
      category: "test",
      action: "probe",
      requestId: "req-log-1",
      route: "/api/x/[param]",
      path: "/api/x/[param]",
    });
    expect(line?.ipHash).toMatch(/^[0-9a-f]{16}$/);
    expect(line).not.toHaveProperty("ip");
    expect(JSON.stringify(line)).not.toContain("203.0.113.7");
  });

  it("logAccessEvent emits one correlation line with hashed identifiers", async () => {
    const request = new NextRequest("https://app.example.test/api/coach/groups/42/archive", {
      method: "PATCH",
      headers: {
        "x-request-id": "req-access-1",
        "x-forwarded-for": "203.0.113.7",
      },
    });

    await withRequestContext(request, async () => {
      logAccessEvent({
        method: "PATCH",
        route: "/api/coach/groups/[param]/archive",
        status: 200,
        durationMs: 12.345,
        userId: 42,
        ip: "203.0.113.7",
      });
    });

    const [line] = loggedLines();
    expect(line).toMatchObject({
      category: "http",
      action: "request_completed",
      requestId: "req-access-1",
      method: "PATCH",
      route: "/api/coach/groups/[param]/archive",
      status: 200,
      durationMs: 12.35,
    });
    expect(line?.userIdHash).toMatch(/^[0-9a-f]{16}$/);
    expect(line?.userIdHash).not.toBe("42");
    expect(line?.ipHash).toMatch(/^[0-9a-f]{16}$/);
    const raw = JSON.stringify(line);
    expect(raw).not.toContain("203.0.113.7");
    expect(raw).not.toContain("42/archive");
  });

  it("logServerEvent redacts nested meta values and never logs the raw user-agent", async () => {
    const request = new NextRequest("https://app.example.test/api/account", {
      headers: {
        "x-request-id": "req-nested-1",
        "x-forwarded-for": "203.0.113.7",
        "user-agent": "SecretBrowser/1.0",
      },
    });

    await withRequestContext(request, async () => {
      logServerEvent({
        category: "test",
        action: "nested",
        level: "error",
        meta: {
          ip: "203.0.113.7",
          userAgent: "SecretBrowser/1.0",
          nested: {
            email: "person@example.test",
            token: "abc",
            userId: 42,
            header: { authorization: "Bearer abc", cookie: "sid=1" },
            safe: "kept",
          },
          list: [{ password: "hunter2" }],
        },
      });
    });

    const [line] = loggedLines();
    const raw = JSON.stringify(line);
    expect(line).not.toHaveProperty("userAgent");
    expect(raw).not.toContain("203.0.113.7");
    expect(raw).not.toContain("SecretBrowser/1.0");
    expect(raw).not.toContain("person@example.test");
    expect(raw).not.toContain("hunter2");
    expect(raw).not.toContain("Bearer abc");
    expect(raw).not.toContain('"userId":42');
    expect(raw).toContain("kept");
  });

  it("attaches the authenticated user id to subsequent events", async () => {
    const request = new NextRequest("https://app.example.test/api/account", {
      headers: { "x-request-id": "req-actor-1", "x-forwarded-for": "203.0.113.7" },
    });

    await withRequestContext(request, async () => {
      setCurrentRequestUserId(42);
      logServerEvent({ category: "test", action: "actor" });
    });

    const [line] = loggedLines();
    expect(line?.userId).toMatch(/^[0-9a-f]{16}$/);
    expect(line?.userId).not.toBe("42");
  });

  it("omits hashed identifiers when AUDIT_HASH_SECRET is missing", async () => {
    delete process.env.AUDIT_HASH_SECRET;
    const request = new NextRequest("https://app.example.test/api/account", {
      headers: { "x-request-id": "req-no-secret", "x-forwarded-for": "203.0.113.7" },
    });

    await withRequestContext(request, async () => {
      setCurrentRequestUserId(42);
      logServerEvent({
        category: "test",
        action: "no-secret",
        meta: { userId: 42, nested: { userId: 7 } },
      });
    });

    const [line] = loggedLines();
    const raw = JSON.stringify(line);
    expect(line?.userId).toBeUndefined();
    expect(raw).not.toContain('"userId":42');
    expect(raw).not.toContain('"userId":7');
    expect(raw).not.toContain("203.0.113.7");
  });

  it("logAccessEvent is silenced by SERVER_ACCESS_LOGS=false", async () => {
    process.env.SERVER_ACCESS_LOGS = "false";
    const request = new NextRequest("https://app.example.test/api/account", {
      headers: { "x-request-id": "req-quiet" },
    });

    await withRequestContext(request, async () => {
      logAccessEvent({
        method: "GET",
        route: "/api/account",
        status: 200,
        durationMs: 1,
      });
    });

    expect(loggedLines()).toHaveLength(0);
  });
});
