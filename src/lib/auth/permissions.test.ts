import { describe, expect, it } from "vitest";
import {
  can,
  hasMfaFactor,
  isMfaSatisfied,
  permissionsFor,
  requiresTwoFactor,
} from "./permissions";

describe("permissions", () => {
  it("gives users only personal resources", () => {
    expect(can("user", "offers:read")).toBe(true);
    expect(can("user", "applications:manage")).toBe(true);
    expect(can("user", "coach:read-groups")).toBe(false);
    expect(can("user", "admin:users")).toBe(false);
  });

  it("lets coaches read their groups but not administer the instance", () => {
    expect(can("coach", "coach:read-groups")).toBe(true);
    expect(can("coach", "coach:manage-beneficiaries")).toBe(true);
    expect(can("coach", "admin:users")).toBe(false);
    expect(can("coach", "admin:audit")).toBe(false);
  });

  it("gives admins every permission", () => {
    const permissions = permissionsFor("admin");
    expect(permissions.has("admin:users")).toBe(true);
    expect(permissions.has("admin:audit")).toBe(true);
    expect(permissions.has("admin:settings")).toBe(true);
    expect(permissions.has("coach:read-groups")).toBe(true);
  });

  it("requires 2FA for staff roles only", () => {
    expect(requiresTwoFactor("admin")).toBe(true);
    expect(requiresTwoFactor("coach")).toBe(true);
    expect(requiresTwoFactor("user")).toBe(false);

    expect(isMfaSatisfied({ role: "admin", mfaMethod: "password" })).toBe(false);
    expect(isMfaSatisfied({ role: "admin", mfaMethod: "passkey" })).toBe(true);
    expect(isMfaSatisfied({ role: "admin", mfaMethod: "totp" })).toBe(true);
    expect(isMfaSatisfied({ role: "admin", mfaMethod: "trusted" })).toBe(true);
    expect(isMfaSatisfied({ role: "user" })).toBe(true);

    expect(hasMfaFactor({ role: "admin", twoFactorEnabled: false, hasPasskey: false })).toBe(false);
    expect(hasMfaFactor({ role: "admin", twoFactorEnabled: false, hasPasskey: true })).toBe(true);
  });
});
