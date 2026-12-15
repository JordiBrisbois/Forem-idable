import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/config/env";

const base = {
  NODE_ENV: "test",
  DATABASE_URL: "postgres://user:pass@localhost:5432/app",
  AUDIT_HASH_SECRET: "audit-secret-value",
};

function parse(overrides: Record<string, string>) {
  return parseServerEnv({ ...base, ...overrides } as unknown as NodeJS.ProcessEnv);
}

function issuePaths(result: ReturnType<typeof parseServerEnv>) {
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("server environment validation", () => {
  it("accepts production with a strong secret and a base URL", () => {
    const result = parse({
      NODE_ENV: "production",
      APP_BASE_URL: "https://app.example.test",
      BETTER_AUTH_SECRET: "a".repeat(32),
    });

    expect(result.success).toBe(true);
  });

  it("rejects production without APP_BASE_URL", () => {
    const result = parse({
      NODE_ENV: "production",
      BETTER_AUTH_SECRET: "a".repeat(32),
    });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain("APP_BASE_URL");
  });

  it("rejects production with a short BETTER_AUTH_SECRET", () => {
    const result = parse({
      NODE_ENV: "production",
      APP_BASE_URL: "https://app.example.test",
      BETTER_AUTH_SECRET: "too-short",
    });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain("BETTER_AUTH_SECRET");
  });

  it("rejects an invalid APP_BASE_URL", () => {
    const result = parse({ APP_BASE_URL: "not-a-url" });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain("APP_BASE_URL");
  });

  it("does not require the auth secret outside production", () => {
    const result = parse({ NODE_ENV: "development" });

    expect(result.success).toBe(true);
  });

  it("accepts optional observability variables and validates the sample rate", () => {
    expect(
      parse({
        SENTRY_DSN: "https://public@glitch.example.test/1",
        SENTRY_ENABLED: "true",
        SENTRY_TRACES_SAMPLE_RATE: "0.01",
      }).success,
    ).toBe(true);

    expect(issuePaths(parse({ SENTRY_TRACES_SAMPLE_RATE: "2" }))).toContain(
      "SENTRY_TRACES_SAMPLE_RATE",
    );
    expect(issuePaths(parse({ SENTRY_TRACES_SAMPLE_RATE: "nope" }))).toContain(
      "SENTRY_TRACES_SAMPLE_RATE",
    );
  });
});
