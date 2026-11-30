import { eq } from "drizzle-orm";
import { ensureDatabase, orm } from "@/lib/server/db";
import { authVerifications } from "@/lib/server/schema";

/**
 * Deletes the "remember this device" verification rows for a user.
 *
 * Better Auth stores a trusted-device record in `auth_verifications` with the
 * user id as `value`. Password changes, 2FA resets and the explicit "forget
 * devices" action all go through here.
 */
export async function revokeTrustedDevices(userId: number): Promise<void> {
  await ensureDatabase();
  if (!orm) return;

  await orm.delete(authVerifications).where(eq(authVerifications.value, String(userId)));
}
