import { scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";
import { verifyPasswordCompat } from "./password";

const scrypt = promisify(scryptCallback);

/** Reproduces the pre-Better-Auth hash so the compatibility path stays covered. */
async function legacyHash(
  password: string,
  salt = "0123456789abcdef0123456789abcdef",
): Promise<string> {
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

describe("password compatibility", () => {
  it("accepts a Better Auth hash", async () => {
    const hash = await hashPassword("correct horse battery staple");

    await expect(
      verifyPasswordCompat({ hash, password: "correct horse battery staple" }),
    ).resolves.toBe(true);
    await expect(verifyPasswordCompat({ hash, password: "wrong" })).resolves.toBe(false);
  });

  it("accepts the legacy scrypt format", async () => {
    const hash = await legacyHash("legacy-password");

    await expect(verifyPasswordCompat({ hash, password: "legacy-password" })).resolves.toBe(true);
    await expect(verifyPasswordCompat({ hash, password: "nope" })).resolves.toBe(false);
  });

  it("rejects malformed hashes without throwing", async () => {
    await expect(verifyPasswordCompat({ hash: "", password: "x" })).resolves.toBe(false);
    await expect(verifyPasswordCompat({ hash: "no-colon", password: "x" })).resolves.toBe(false);
    await expect(verifyPasswordCompat({ hash: "salt:zz", password: "x" })).resolves.toBe(false);
  });
});
