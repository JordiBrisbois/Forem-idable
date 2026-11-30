import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { runtimeConfig } from "@/config/runtime";
import { proxy } from "./proxy";

function request(pathname: string, cookie?: string) {
  return new NextRequest(`https://app.example.test${pathname}`, {
    headers: cookie ? { cookie } : undefined,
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

  it("adds a per-request nonce to the CSP", () => {
    const first = proxy(request("/stats")).headers.get("content-security-policy") ?? "";
    const second = proxy(request("/stats")).headers.get("content-security-policy") ?? "";

    expect(first).toMatch(/script-src 'self' 'nonce-[a-f0-9]{32}' 'strict-dynamic'/);
    expect(first).not.toBe(second);
  });
});
