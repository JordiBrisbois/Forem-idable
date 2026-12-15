import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCsp, createNonce, getSentryOrigin } from "./csp";

afterEach(() => {
  vi.unstubAllEnvs();
});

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

  it("adds the Sentry origin to connect-src only when provided", () => {
    expect(buildCsp("abc123", { sentryOrigin: "https://glitch.example.test" })).toContain(
      "connect-src 'self' https://www.odwb.be https://www.leforem.be https://api.adzuna.com https://glitch.example.test",
    );
    expect(buildCsp("abc123", {})).not.toContain("glitch.example.test");
  });

  it("derives the origin from a valid DSN and honours the kill switch", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SENTRY_ENABLED", "true");
    vi.stubEnv("SENTRY_DSN", "https://public@glitch.example.test/1");
    expect(getSentryOrigin()).toBe("https://glitch.example.test");

    vi.stubEnv("SENTRY_ENABLED", "false");
    expect(getSentryOrigin()).toBeNull();

    vi.stubEnv("SENTRY_ENABLED", "true");
    vi.stubEnv("SENTRY_DSN", "http://insecure.example.test/1");
    expect(getSentryOrigin()).toBeNull();
  });
});
