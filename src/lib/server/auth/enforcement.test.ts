import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isMfaEnforcementDisabled } from "./enforcement";

const env = process.env as Record<string, string | undefined>;

describe("isMfaEnforcementDisabled", () => {
  const ORIGINAL = {
    flag: env.AUTH_DISABLE_2FA_ENFORCEMENT,
    nodeEnv: env.NODE_ENV,
    e2e: env.E2E_REAL_DB,
  };

  beforeEach(() => {
    delete env.AUTH_DISABLE_2FA_ENFORCEMENT;
    env.NODE_ENV = "test";
    delete env.E2E_REAL_DB;
  });

  afterEach(() => {
    if (ORIGINAL.flag === undefined) delete env.AUTH_DISABLE_2FA_ENFORCEMENT;
    else env.AUTH_DISABLE_2FA_ENFORCEMENT = ORIGINAL.flag;
    if (ORIGINAL.nodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = ORIGINAL.nodeEnv;
    if (ORIGINAL.e2e === undefined) delete env.E2E_REAL_DB;
    else env.E2E_REAL_DB = ORIGINAL.e2e;
    vi.unstubAllEnvs();
  });

  it("is false without the explicit test flag", () => {
    expect(isMfaEnforcementDisabled()).toBe(false);
    env.NODE_ENV = "production";
    expect(isMfaEnforcementDisabled()).toBe(false);
  });

  it("is active outside production or with the E2E database flag", () => {
    env.AUTH_DISABLE_2FA_ENFORCEMENT = "1";
    env.NODE_ENV = "test";
    expect(isMfaEnforcementDisabled()).toBe(true);

    env.NODE_ENV = "production";
    delete env.E2E_REAL_DB;
    expect(isMfaEnforcementDisabled()).toBe(false);

    env.E2E_REAL_DB = "1";
    expect(isMfaEnforcementDisabled()).toBe(true);
  });
});
