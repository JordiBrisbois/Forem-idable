import { describe, expect, it } from "vitest";
import { buildRuntimeConfig } from "@/config/runtime";

const base = {
  NODE_ENV: "production",
  APP_NAME: "Test",
  APP_EXPORT_FILENAME_PREFIX: "test",
  APP_STORAGE_NAMESPACE: "test",
  APP_CALENDAR_UID_DOMAIN: "test",
};

function config(overrides: Record<string, string | undefined>) {
  return buildRuntimeConfig({ ...base, ...overrides });
}

describe("observability runtime config", () => {
  it("is disabled when no DSN is configured", () => {
    const runtime = config({});

    expect(runtime.observability.enabled).toBe(false);
    expect(runtime.observability.sentryDsn).toBe("");
    expect(runtime.observability.tracesSampleRate).toBe(0);
  });

  it("enables a valid HTTPS DSN and keeps the environment/release", () => {
    const runtime = config({
      SENTRY_DSN: "https://public@glitch.example.test/1",
      SENTRY_ENVIRONMENT: "staging",
      SENTRY_RELEASE: "abc123",
    });

    expect(runtime.observability).toMatchObject({
      enabled: true,
      sentryDsn: "https://public@glitch.example.test/1",
      environment: "staging",
      release: "abc123",
      tracesSampleRate: 0,
    });
  });

  it("honours SENTRY_ENABLED=false without removing the DSN", () => {
    const runtime = config({
      SENTRY_DSN: "https://public@glitch.example.test/1",
      SENTRY_ENABLED: "false",
    });

    expect(runtime.observability.enabled).toBe(false);
    expect(runtime.observability.sentryDsn).toBe(
      "https://public@glitch.example.test/1"
    );
  });

  it("rejects an invalid DSN and an insecure DSN in production", () => {
    expect(config({ SENTRY_DSN: "not-a-url" }).observability.enabled).toBe(false);
    expect(
      config({ SENTRY_DSN: "http://public@glitch.example.test/1" }).observability.enabled
    ).toBe(false);
  });

  it("accepts an HTTP DSN outside production and clamps the sample rate", () => {
    const development = buildRuntimeConfig({
      ...base,
      NODE_ENV: "development",
      SENTRY_DSN: "http://public@localhost:8000/1",
      SENTRY_TRACES_SAMPLE_RATE: "0.25",
    });

    expect(development.observability.enabled).toBe(true);
    expect(development.observability.tracesSampleRate).toBe(0.25);
    expect(
      config({ SENTRY_DSN: "https://x@glitch.example.test/1", SENTRY_TRACES_SAMPLE_RATE: "2" })
        .observability.tracesSampleRate
    ).toBe(1);
  });

  it("falls back to the commit when SENTRY_RELEASE is absent", () => {
    const runtime = config({
      SENTRY_DSN: "https://public@glitch.example.test/1",
      SOURCE_COMMIT: "deadbeef",
    });

    expect(runtime.observability.release).toBe("deadbeef");
  });
});
