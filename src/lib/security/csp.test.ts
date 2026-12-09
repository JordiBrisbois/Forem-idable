import { describe, expect, it } from "vitest";
import { buildCsp, createNonce } from "./csp";

describe("Content-Security-Policy", () => {
  it("creates a per-request nonce", () => {
    const a = createNonce();
    const b = createNonce();

    expect(a).toHaveLength(32);
    expect(a).not.toBe(b);
  });

  it("uses the nonce and strict-dynamic without unsafe-eval in production", () => {
    const csp = buildCsp("abc123", { dev: false });

    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("script-src-attr 'none'");
  });

  it("allows eval only in development and the analytics origin when enabled", () => {
    expect(buildCsp("abc123", { dev: true })).toContain("'unsafe-eval'");

    const csp = buildCsp("abc123", { analyticsOrigin: "https://stats.example.test" });
    expect(csp).toContain("https://stats.example.test");
  });
});
