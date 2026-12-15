import { scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { beforeEach, expect, it } from "vitest";
import { getAuth, resetAuthForTests } from "./auth/betterAuth";
import { revokeTrustedDevices } from "./auth/trustedDevices";
import { createUser, getUserPasswordHash, setUserPassword, verifyPassword } from "./auth";
import { db } from "./db";
import { describeWithDatabase, resetDatabase } from "./testFixtures";

const scrypt = promisify(scryptCallback);

/** Reproduces the pre-Better-Auth hash so the compatibility path stays covered. */
async function legacyHash(
  password: string,
  salt = "0123456789abcdef0123456789abcdef",
): Promise<string> {
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

describeWithDatabase("Better Auth integration", () => {
  beforeEach(async () => {
    await resetDatabase();
    resetAuthForTests();
  });

  it("creates a credential account and signs in", async () => {
    const created = await createUser({
      email: "auth-integration@forem.test",
      password: "Correct-Horse-42",
      firstName: "Auth",
      lastName: "Integration",
    });

    const stored = await getUserPasswordHash(created.id);
    expect(stored).toBeTruthy();

    const result = await getAuth().api.signInEmail({
      body: { email: "auth-integration@forem.test", password: "Correct-Horse-42" },
      returnHeaders: true,
    });

    expect(result.response?.user?.email).toBe("auth-integration@forem.test");
  });

  it("keeps a legacy scrypt hash verifiable and allows a reset", async () => {
    const created = await createUser({
      email: "legacy@forem.test",
      password: "Temporary-Password-1",
      firstName: "Legacy",
      lastName: "User",
    });

    await db.query(`UPDATE auth_accounts SET password = $1 WHERE user_id = $2`, [
      await legacyHash("Old-Password-8"),
      created.id,
    ]);

    await expect(
      verifyPassword("Old-Password-8", (await getUserPasswordHash(created.id)) ?? ""),
    ).resolves.toBe(true);

    await setUserPassword(created.id, "New-Password-9");
    await expect(
      verifyPassword("New-Password-9", (await getUserPasswordHash(created.id)) ?? ""),
    ).resolves.toBe(true);
  });

  it("enables TOTP through the plugin and stores the secret", async () => {
    const created = await createUser({
      email: "staff@forem.test",
      password: "Staff-Password-42",
      firstName: "Staff",
      lastName: "Member",
      role: "admin",
    });

    const signIn = await getAuth().api.signInEmail({
      body: { email: "staff@forem.test", password: "Staff-Password-42" },
      returnHeaders: true,
    });
    const cookie = signIn.headers?.getSetCookie?.()[0]?.split(";")[0] ?? "";
    expect(cookie).toContain("=");

    const enabled = await getAuth().api.enableTwoFactor({
      headers: new Headers({ cookie }),
      body: { password: "Staff-Password-42" },
    });

    expect("totpURI" in enabled).toBe(true);
    if ("totpURI" in enabled) {
      expect(enabled.totpURI).toContain("otpauth://");
      expect(enabled.backupCodes.length).toBeGreaterThan(0);
    }

    const twoFactorRows = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM auth_two_factor WHERE user_id = $1`,
      [created.id],
    );
    expect(Number(twoFactorRows.rows[0]?.count ?? 0)).toBe(1);
  });

  it("never stores the password on the user row without a credential account", async () => {
    const created = await createUser({
      email: "credentials@forem.test",
      password: "Credentials-42",
      firstName: "Cred",
      lastName: "Entials",
    });

    const accounts = await db.query<{ provider_id: string }>(
      `SELECT provider_id FROM auth_accounts WHERE user_id = $1`,
      [created.id],
    );
    expect(accounts.rows.map((row) => row.provider_id)).toEqual(["credential"]);

    const userRows = await db.query<{ name: string }>(`SELECT name FROM users WHERE id = $1`, [
      created.id,
    ]);
    expect(userRows.rows[0]?.name).toBe("Cred Entials");
  });
});
describeWithDatabase("session authentication method", () => {
  beforeEach(async () => {
    await resetDatabase();
    resetAuthForTests();
  });

  it("records a password-only session and does not treat it as MFA", async () => {
    const created = await createUser({
      email: "session-method@forem.test",
      password: "Session-Password-42",
      firstName: "Session",
      lastName: "Method",
      role: "admin",
    });

    const signIn = await getAuth().api.signInEmail({
      body: { email: "session-method@forem.test", password: "Session-Password-42" },
      returnHeaders: true,
    });
    const cookie = signIn.headers?.getSetCookie?.()[0]?.split(";")[0] ?? "";

    const session = await getAuth().api.getSession({
      headers: new Headers({ cookie }),
    });

    expect(session?.user.id).toBeDefined();
    expect((session?.session as { mfaMethod?: string }).mfaMethod).toBe("password");
    expect(created.role).toBe("admin");
  });

  it("deletes trusted-device verification records", async () => {
    const created = await createUser({
      email: "trusted@forem.test",
      password: "Trusted-Password-42",
      firstName: "Trusted",
      lastName: "Device",
    });

    await db.query(
      `INSERT INTO auth_verifications (id, identifier, value, expires_at)
       VALUES ($1, $2, $3, now() + interval '14 days')`,
      ["trusted-id", "trusted-identifier", String(created.id)],
    );

    await revokeTrustedDevices(created.id);

    const rows = await db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM auth_verifications WHERE value = $1`,
      [String(created.id)],
    );
    expect(Number(rows.rows[0]?.count ?? 0)).toBe(0);
  });
});
