import { scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { verifyPassword as verifyBetterAuthPassword } from "better-auth/crypto";

const scrypt = promisify(scryptCallback);

/**
 * Passwords created before Better Auth used Node's scrypt defaults
 * (`N=16384, r=8, p=1`) in the `salt:hex` format. Better Auth uses the same
 * format with `r=16`, so neither the string nor a prefix tells them apart.
 *
 * The verifier therefore tries the Better Auth parameters first, then the legacy
 * ones. New passwords are written by Better Auth; old hashes keep working until
 * the account is reset.
 */
export async function verifyPasswordCompat(data: {
  hash: string;
  password: string;
}): Promise<boolean> {
  const [salt, expectedHex] = data.hash.split(":");
  if (!salt || !expectedHex) return false;

  try {
    if (await verifyBetterAuthPassword({ hash: data.hash, password: data.password })) {
      return true;
    }
  } catch {
    // Malformed hash for Better Auth: fall through to the legacy verifier.
  }

  try {
    const derived = (await scrypt(data.password, salt, 64)) as Buffer;
    const expected = Buffer.from(expectedHex, "hex");
    return expected.length === derived.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/** Legacy scrypt hashing, kept for the migration script and its tests. */
export async function hashLegacyPassword(
  password: string,
  salt = "0123456789abcdef0123456789abcdef"
): Promise<string> {
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}
