import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { logServerEventMock, captureServerExceptionMock } = vi.hoisted(() => ({
  logServerEventMock: vi.fn(),
  captureServerExceptionMock: vi.fn(),
}));

vi.mock("@/lib/server/rateLimit", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true })),
}));

vi.mock("@/lib/server/observability", () => ({
  logServerEvent: logServerEventMock,
  withRouteContext: (_request: unknown, _route: string, run: () => Promise<Response>) => run(),
}));

vi.mock("@/lib/server/observability/sentry", () => ({
  captureServerException: captureServerExceptionMock,
}));

import { GET } from "./route";

function request() {
  return new Request("https://app.test/api/pdf/2178146") as unknown as NextRequest;
}

const params = { params: Promise.resolve({ id: "2178146" }) };

function timeoutError() {
  return Object.assign(new Error("The operation was aborted due to timeout"), {
    name: "TimeoutError",
  });
}

function pdfResponse() {
  return new Response(new Uint8Array([37, 80, 68, 70]), {
    status: 200,
    headers: { "content-type": "application/pdf" },
  });
}

describe("GET /api/pdf/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("falls back to the next candidate when the first one times out", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(timeoutError())
      .mockResolvedValueOnce(pdfResponse());
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(request(), params);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(logServerEventMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "pdf_upstream_failed", level: "warn" }),
    );
    expect(captureServerExceptionMock).not.toHaveBeenCalled();
  });

  it("returns 504 when every candidate times out, without reporting it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timeoutError()));

    const response = await GET(request(), params);

    expect(response.status).toBe(504);
    expect(captureServerExceptionMock).not.toHaveBeenCalled();
  });

  it("returns 404 when the upstream answers but has no PDF", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));

    const response = await GET(request(), params);

    expect(response.status).toBe(404);
  });
});
