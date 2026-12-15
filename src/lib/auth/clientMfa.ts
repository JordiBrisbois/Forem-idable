import { isMfaSatisfied } from "@/lib/auth/permissions";
import type { UserRole } from "@/types/auth";

/**
 * Client-side mirror of the staff 2FA gate. Kept in one helper so the admin and
 * coach pages cannot drift on the public test flag.
 */
export function isClientMfaRequired(
  user:
    | {
        role: UserRole;
        mfaMethod?: string;
      }
    | null
    | undefined,
): boolean {
  if (!user) return false;
  if (process.env.NEXT_PUBLIC_AUTH_DISABLE_2FA_ENFORCEMENT === "1") return false;
  return !isMfaSatisfied(user);
}
