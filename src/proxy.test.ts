import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { runtimeConfig } from "@/config/runtime";
import { proxy } from "./proxy";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function request(pathname: string, cookie?: string, headers?: Record<string, string>) {
  return new NextRequest(`https://app.example.test${pathname}`, {
    headers: {
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
  });
}

describe("proxy session detection", () => {
  const base = runtimeConfig.app.sessionCookieName;

  it("accepts the configured cookie and its secure production variant", () => {
    for (const name of [base, `__Secure-${base}`]) {
      const response = proxy(request("/account", `${name}=token`));
      expect(response.status).toBe(200);
    }
  });

  it("redirects to the home page without a session cookie", () => {
    const response = proxy(request("/account"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/");
  });

  it("lets public pages through without a cookie", () => {
    expect(proxy(request("/stats")).status).toBe(200);
    expect(proxy(request("/emplois/informatique")).status).toBe(200);
  });

  it("lets Bearer API routes and alert unsubscribe links through without a session cookie", () => {
    expect(proxy(request("/api/v1/cohorts")).status).toBe(200);
    expect(proxy(request("/api/v1/openapi.json")).status).toBe(200);
    expect(proxy(request("/api/external/users")).status).toBe(200);
    expect(proxy(request("/api/alerts/unsubscribe?token=abc")).status).toBe(200);
  });

  it("does not treat a sibling path sharing a public prefix as public", () => {
    expect(proxy(request("/api/pdfx")).status).toBe(403);
  });

  it("adds a per-request nonce to the CSP", () => {
    const first = proxy(request("/stats")).headers.get("content-security-policy") ?? "";
    const second = proxy(request("/stats")).headers.get("content-security-policy") ?? "";

    expect(first).toMatch(/script-src 'self' 'nonce-[a-f0-9]{32}' 'strict-dynamic'/);
    expect(first).not.toBe(second);
  });
});

describe("proxy request id", () => {
  it("generates a UUID when the incoming header is absent", () => {
    const first = proxy(request("/stats")).headers.get("x-request-id") ?? "";
    const second = proxy(request("/stats")).headers.get("x-request-id") ?? "";

    expect(first).toMatch(UUID_PATTERN);
    expect(second).toMatch(UUID_PATTERN);
    expect(first).not.toBe(second);
  });

  it("preserves a valid incoming request id", () => {
    const response = proxy(request("/stats", undefined, { "x-request-id": "req-test-123" }));

    expect(response.headers.get("x-request-id")).toBe("req-test-123");
  });

  it("regenerates an invalid or oversized incoming request id", () => {
    for (const invalid of ["not valid!", "a".repeat(200)]) {
      const response = proxy(request("/stats", undefined, { "x-request-id": invalid }));
      const requestId = response.headers.get("x-request-id") ?? "";

      expect(requestId).toMatch(UUID_PATTERN);
      expect(requestId).not.toBe(invalid);
    }
  });

  it("stamps the request id on redirects and API 403 responses", async () => {
    const redirect = proxy(request("/account", undefined, { "x-request-id": "req-redirect" }));
    expect(redirect.status).toBe(307);
    expect(redirect.headers.get("x-request-id")).toBe("req-redirect");

    const forbidden = proxy(request("/api/account", undefined, { "x-request-id": "req-403" }));
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers.get("x-request-id")).toBe("req-403");
    await expect(forbidden.json()).resolves.toEqual({ error: "Forbidden", requestId: "req-403" });
  });

  it("propagates the request id downstream", () => {
    const response = proxy(request("/stats", undefined, { "x-request-id": "req-downstream" }));

    expect(response.headers.get("x-middleware-request-x-request-id")).toBe("req-downstream");
  });
});
