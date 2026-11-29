import { describe, expect, it } from "vitest";
import { can, isTwoFactorSatisfied, permissionsFor, requiresTwoFactor } from "./permissions";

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

    expect(isTwoFactorSatisfied({ role: "admin", twoFactorEnabled: false })).toBe(false);
    expect(isTwoFactorSatisfied({ role: "admin", twoFactorEnabled: true })).toBe(true);
    expect(isTwoFactorSatisfied({ role: "user" })).toBe(true);
  });
});
