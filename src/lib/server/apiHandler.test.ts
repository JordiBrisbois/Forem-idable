import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { withExternalHandler, withSessionHandler } from "@/lib/server/apiHandler";
import { coachGroupCreateSchema } from "@/lib/server/requestSchemas";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/server/errors";
import { getCurrentRequestContext, logServerEvent } from "@/lib/server/observability";

const mockGetCurrentUser = vi.fn();
const mockRequireCoachAccess = vi.fn();
const mockRequireAdminAccess = vi.fn();
const mockRequireExternalApiAccess = vi.fn();
const mockCaptureServerException = vi.fn();

vi.mock("@/lib/server/observability/sentry", () => ({
  captureServerException: (...args: unknown[]) => mockCaptureServerException(...args),
}));

// Only the access layer is mocked. The wrapper under test uses the real CSRF
// check, Zod schemas, and error mapping so this exercises their integration.
vi.mock("@/lib/server/auth", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock("@/lib/server/coach", () => ({
  requireCoachAccess: () => mockRequireCoachAccess(),
  requireAdminAccess: () => mockRequireAdminAccess(),
}));

vi.mock("@/lib/server/externalApiRoute", () => ({
  requireExternalApiAccess: () => mockRequireExternalApiAccess(),
}));

const ORIGIN = "https://app.example.test";
const adminUser = {
  id: 1,
  email: "admin@example.test",
  firstName: "Ada",
  lastName: "Admin",
  role: "admin" as const,
};
const plainUser = {
  id: 2,
  email: "user@example.test",
  firstName: "Cam",
  lastName: "User",
  role: "user" as const,
};

const FIXED_REQUEST_ID = "req-fixed-1";
const ORIGINAL_AUDIT_SECRET = process.env.AUDIT_HASH_SECRET;
const ORIGINAL_ACCESS_LOGS = process.env.SERVER_ACCESS_LOGS;

beforeEach(() => {
  process.env.AUDIT_HASH_SECRET = "test-audit-secret";
  delete process.env.SERVER_ACCESS_LOGS;
});

afterEach(() => {
  if (ORIGINAL_AUDIT_SECRET === undefined) delete process.env.AUDIT_HASH_SECRET;
  else process.env.AUDIT_HASH_SECRET = ORIGINAL_AUDIT_SECRET;
  if (ORIGINAL_ACCESS_LOGS === undefined) delete process.env.SERVER_ACCESS_LOGS;
  else process.env.SERVER_ACCESS_LOGS = ORIGINAL_ACCESS_LOGS;
  vi.restoreAllMocks();
});

function getRequest(path: string, requestId = FIXED_REQUEST_ID) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method: "GET",
    headers: { "x-request-id": requestId, "x-forwarded-for": "203.0.113.7" },
  });
}

function jsonRequest(path: string, body: unknown, origin = ORIGIN, method = "POST") {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: {
      origin,
      "content-type": "application/json",
      "x-request-id": FIXED_REQUEST_ID,
      "x-forwarded-for": "203.0.113.7",
    },
    body: JSON.stringify(body),
  });
}

function errorExpectation(message: string) {
  return { error: message, requestId: FIXED_REQUEST_ID };
}

function loggedLines(logSpy: ReturnType<typeof vi.spyOn>) {
  const calls = logSpy.mock.calls as unknown[][];
  return calls
    .map((call: unknown[]) => String(call[0]))
    .flatMap((line: string) => {
      try {
        return [JSON.parse(line) as Record<string, unknown>];
      } catch {
        return [];
      }
    });
}

function accessLines(logSpy: ReturnType<typeof vi.spyOn>) {
  return loggedLines(logSpy).filter(
    (line: Record<string, unknown>) => line.action === "request_completed",
  );
}

describe("withSessionHandler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 for an unauthenticated user-scoped route", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    let called = false;
    const route = withSessionHandler({ access: "user", fallbackMessage: "boom" }, async () => {
      called = true;
      return NextResponse.json({ ok: true });
    });

    const response = await route(getRequest("/api/account"));

    expect(response.status).toBe(401);
    expect(response.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    await expect(response.json()).resolves.toEqual(errorExpectation("Unauthorized"));
    expect(called).toBe(false);
  });

  it("returns 403 when the coach guard fails", async () => {
    mockRequireCoachAccess.mockResolvedValue(null);
    let called = false;
    const route = withSessionHandler({ access: "coach", fallbackMessage: "boom" }, async () => {
      called = true;
      return NextResponse.json({ ok: true });
    });

    const response = await route(getRequest("/api/coach/dashboard"));

    expect(response.status).toBe(403);
    expect(response.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    await expect(response.json()).resolves.toEqual(errorExpectation("Forbidden"));
    expect(called).toBe(false);
  });

  it("passes the typed user and a Zod-validated body to the handler", async () => {
    mockRequireAdminAccess.mockResolvedValue(adminUser);
    const route = withSessionHandler(
      { access: "admin", body: coachGroupCreateSchema, fallbackMessage: "boom" },
      async ({ user, body }) => NextResponse.json({ role: user.role, name: body.name }),
    );

    const response = await route(jsonRequest("/api/coach/groups", { name: "Promo 2026" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ role: "admin", name: "Promo 2026" });
  });

  it("rejects an invalid body with 400 (custom message) before the handler runs", async () => {
    mockRequireAdminAccess.mockResolvedValue(adminUser);
    let called = false;
    const route = withSessionHandler(
      {
        access: "admin",
        body: coachGroupCreateSchema,
        bodyErrorMessage: "Nom de cohorte requis.",
        fallbackMessage: "boom",
      },
      async () => {
        called = true;
        return NextResponse.json({ ok: true });
      },
    );

    const response = await route(jsonRequest("/api/coach/groups", {}));

    expect(response.status).toBe(400);
    expect(response.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    await expect(response.json()).resolves.toEqual(errorExpectation("Nom de cohorte requis."));
    expect(called).toBe(false);
  });

  it("blocks cross-origin mutations with the real CSRF check", async () => {
    mockRequireAdminAccess.mockResolvedValue(adminUser);
    let called = false;
    const route = withSessionHandler({ access: "admin", fallbackMessage: "boom" }, async () => {
      called = true;
      return NextResponse.json({ ok: true });
    });

    const response = await route(
      jsonRequest("/api/coach/groups", { name: "x" }, "https://evil.example"),
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    await expect(response.json()).resolves.toEqual(errorExpectation("Requête interdite."));
    expect(called).toBe(false);
  });

  it("maps domain errors to HTTP status and message", async () => {
    mockGetCurrentUser.mockResolvedValue(plainUser);

    const forbidden = withSessionHandler({ access: "user", fallbackMessage: "boom" }, async () => {
      throw new ForbiddenError();
    });
    const forbiddenResponse = await forbidden(getRequest("/api/account"));
    expect(forbiddenResponse.status).toBe(403);
    expect(forbiddenResponse.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    await expect(forbiddenResponse.json()).resolves.toEqual(errorExpectation("Forbidden"));

    const notFound = withSessionHandler({ access: "user", fallbackMessage: "boom" }, async () => {
      throw new NotFoundError("Utilisateur introuvable.");
    });
    const notFoundResponse = await notFound(getRequest("/api/account"));
    expect(notFoundResponse.status).toBe(404);
    await expect(notFoundResponse.json()).resolves.toEqual(
      errorExpectation("Utilisateur introuvable."),
    );

    const conflict = withSessionHandler({ access: "user", fallbackMessage: "boom" }, async () => {
      throw new ConflictError("Conflit.");
    });
    const conflictResponse = await conflict(getRequest("/api/account"));
    expect(conflictResponse.status).toBe(409);
    await expect(conflictResponse.json()).resolves.toEqual(errorExpectation("Conflit."));

    const unexpected = withSessionHandler(
      { access: "user", fallbackMessage: "Échec inattendu." },
      async () => {
        throw new Error("kaboom");
      },
    );
    const unexpectedResponse = await unexpected(getRequest("/api/account"));
    expect(unexpectedResponse.status).toBe(500);
    expect(unexpectedResponse.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    await expect(unexpectedResponse.json()).resolves.toEqual(errorExpectation("Échec inattendu."));

    // 4xx domain errors are expected and must not pollute GlitchTip; only the
    // unexpected 500 is captured.
    expect(mockCaptureServerException).toHaveBeenCalledTimes(1);
    expect(mockCaptureServerException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ category: "user", route: "/api/account" }),
    );
  });

  it("does not map an arbitrary message that merely contains a domain word", async () => {
    mockGetCurrentUser.mockResolvedValue(plainUser);

    const route = withSessionHandler({ access: "user", fallbackMessage: "Échec." }, async () => {
      throw new Error("NotFound was mentioned in a weird log");
    });
    const response = await route(getRequest("/api/account"));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual(errorExpectation("Échec."));
  });

  it("stamps the header and emits a redacted access log on success", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    mockRequireAdminAccess.mockResolvedValue(adminUser);
    const route = withSessionHandler(
      { access: "admin", body: coachGroupCreateSchema, fallbackMessage: "boom" },
      async () => NextResponse.json({ ok: true }),
    );

    const response = await route(jsonRequest("/api/coach/groups", { name: "Promo 2026" }));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    const [line] = accessLines(logSpy);
    expect(line).toMatchObject({
      category: "http",
      action: "request_completed",
      requestId: FIXED_REQUEST_ID,
      method: "POST",
      route: "/api/coach/groups",
      status: 200,
    });
    expect(line?.userIdHash).toMatch(/^[0-9a-f]{16}$/);
    expect(line?.userIdHash).not.toBe(String(adminUser.id));
    expect(line?.ipHash).toMatch(/^[0-9a-f]{16}$/);
    const raw = JSON.stringify(line);
    expect(raw).not.toContain("203.0.113.7");
    expect(raw).not.toContain("Promo 2026");
  });

  it("blocks a staff session that did not satisfy the second factor", async () => {
    const env = process.env as Record<string, string | undefined>;
    const originalNodeEnv = env.NODE_ENV;
    const originalFlag = env.AUTH_DISABLE_2FA_ENFORCEMENT;
    const originalE2e = env.E2E_REAL_DB;
    env.NODE_ENV = "production";
    delete env.AUTH_DISABLE_2FA_ENFORCEMENT;
    delete env.E2E_REAL_DB;

    try {
      mockRequireCoachAccess.mockResolvedValue({
        id: 5,
        role: "coach",
        email: "coach@example.test",
        mfaMethod: "password",
      });
      let called = false;
      const route = withSessionHandler({ access: "coach", fallbackMessage: "boom" }, async () => {
        called = true;
        return NextResponse.json({ ok: true });
      });

      const response = await route(getRequest("/api/coach/dashboard"));

      expect(response.status).toBe(403);
      expect(called).toBe(false);
      await expect(response.json()).resolves.toEqual({
        error: "2FA_REQUIRED",
        message: "Activez la double authentification pour accéder à cet espace.",
        requestId: FIXED_REQUEST_ID,
      });
    } finally {
      if (originalNodeEnv === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = originalNodeEnv;
      if (originalFlag === undefined) delete env.AUTH_DISABLE_2FA_ENFORCEMENT;
      else env.AUTH_DISABLE_2FA_ENFORCEMENT = originalFlag;
      if (originalE2e === undefined) delete env.E2E_REAL_DB;
      else env.E2E_REAL_DB = originalE2e;
    }
  });

  it("propagates the authenticated user id into the request context", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    mockGetCurrentUser.mockResolvedValue(plainUser);
    let contextUserId: number | undefined;
    const route = withSessionHandler({ access: "user", fallbackMessage: "boom" }, async () => {
      contextUserId = getCurrentRequestContext()?.userId;
      logServerEvent({ category: "test", action: "probe" });
      return NextResponse.json({ ok: true });
    });

    const response = await route(getRequest("/api/account"));

    expect(response.status).toBe(200);
    expect(contextUserId).toBe(plainUser.id);
    const probe = loggedLines(logSpy).find((line) => line.action === "probe");
    expect(probe?.userId).toMatch(/^[0-9a-f]{16}$/);
    expect(probe?.userId).not.toBe(String(plainUser.id));
  });

  it("emits an access log for early 401 responses without a user hash", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    mockGetCurrentUser.mockResolvedValue(null);
    const route = withSessionHandler({ access: "user", fallbackMessage: "boom" }, async () =>
      NextResponse.json({ ok: true }),
    );

    const response = await route(getRequest("/api/account"));

    expect(response.status).toBe(401);
    const [line] = accessLines(logSpy);
    expect(line).toMatchObject({
      requestId: FIXED_REQUEST_ID,
      method: "GET",
      route: "/api/account",
      status: 401,
    });
    expect(line?.userIdHash).toBeUndefined();
  });

  it("redacts route params in the access log and stamps errors with 500", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    mockRequireCoachAccess.mockResolvedValue({ id: 3, role: "coach" });
    const route = withSessionHandler({ access: "coach", fallbackMessage: "Échec." }, async () => {
      throw new Error("kaboom");
    });

    const response = await route(
      new NextRequest(`${ORIGIN}/api/coach/groups/42`, {
        method: "PATCH",
        headers: { origin: ORIGIN, "x-request-id": FIXED_REQUEST_ID },
      }),
      { params: Promise.resolve({ groupId: "42" }) },
    );

    expect(response.status).toBe(500);
    expect(response.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    await expect(response.json()).resolves.toEqual(errorExpectation("Échec."));

    const [line] = accessLines(logSpy);
    expect(line).toMatchObject({
      requestId: FIXED_REQUEST_ID,
      method: "PATCH",
      route: "/api/coach/groups/[param]",
      status: 500,
    });
    expect(JSON.stringify(line)).not.toContain("/42");
    expect(mockCaptureServerException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ route: "/api/coach/groups/[param]" }),
    );
  });

  it("keeps the header when SERVER_ACCESS_LOGS=false", async () => {
    process.env.SERVER_ACCESS_LOGS = "false";
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    mockGetCurrentUser.mockResolvedValue(plainUser);
    const route = withSessionHandler({ access: "user", fallbackMessage: "boom" }, async () =>
      NextResponse.json({ ok: true }),
    );

    const response = await route(getRequest("/api/account"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe(FIXED_REQUEST_ID);
    expect(accessLines(logSpy)).toHaveLength(0);
  });

  it("forwards dynamic route params to the handler", async () => {
    mockRequireCoachAccess.mockResolvedValue({ id: 3, role: "coach" });
    const route = withSessionHandler(
      { access: "coach", fallbackMessage: "boom" },
      async ({ params }) => NextResponse.json({ groupId: params.groupId }),
    );

    const response = await route(
      new NextRequest(`${ORIGIN}/api/coach/groups/42/archive`, {
        method: "PATCH",
        headers: { origin: ORIGIN },
      }),
      { params: Promise.resolve({ groupId: "42" }) },
    );

    await expect(response.json()).resolves.toEqual({ groupId: "42" });
  });
});

describe("withExternalHandler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the guard response when access is denied", async () => {
    mockRequireExternalApiAccess.mockResolvedValue(
      NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    );
    let called = false;
    const route = withExternalHandler({ fallbackMessage: "boom" }, async () => {
      called = true;
      return NextResponse.json({ ok: true });
    });

    const response = await route(getRequest("/api/external/users"));

    expect(response.status).toBe(401);
    expect(called).toBe(false);
  });

  it("passes the resolved actor to the handler", async () => {
    mockRequireExternalApiAccess.mockResolvedValue({
      id: 9,
      email: "coach@example.test",
      firstName: "Co",
      lastName: "Ach",
      role: "coach",
    });

    const route = withExternalHandler({ fallbackMessage: "boom" }, async ({ actor }) =>
      NextResponse.json({ id: actor.id, role: actor.role }),
    );

    const response = await route(getRequest("/api/external/users"));

    await expect(response.json()).resolves.toEqual({ id: 9, role: "coach" });
  });
});
