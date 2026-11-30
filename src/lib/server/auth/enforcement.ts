/**
 * Test-only escape hatch for the staff MFA gate.
 *
 * It must never be usable on a production deployment: `E2E_REAL_DB=1` is set
 * only by the E2E runner, and development keeps it available for local checks.
 * A stray `AUTH_DISABLE_2FA_ENFORCEMENT=1` in production is therefore inert.
 */
export function isMfaEnforcementDisabled(): boolean {
  if (process.env.AUTH_DISABLE_2FA_ENFORCEMENT !== "1") return false;
  return process.env.NODE_ENV !== "production" || process.env.E2E_REAL_DB === "1";
}
