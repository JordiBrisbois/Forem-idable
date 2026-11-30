import type { UserRole } from "@/types/auth";

/**
 * Explicit permission matrix.
 *
 * Authorization belongs to the application, not to the auth library: Better Auth
 * authenticates, these rules decide. Keeping them in one typed map makes the
 * admin/coach/user differences reviewable and testable.
 */
export type Permission =
  | "offers:read"
  | "applications:manage"
  | "messages:send"
  | "coach:read-groups"
  | "coach:manage-beneficiaries"
  | "admin:users"
  | "admin:audit"
  | "admin:api-keys"
  | "admin:settings"
  | "admin:stats";

const USER_PERMISSIONS: Permission[] = ["offers:read", "applications:manage", "messages:send"];

const COACH_PERMISSIONS: Permission[] = [
  ...USER_PERMISSIONS,
  "coach:read-groups",
  "coach:manage-beneficiaries",
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...COACH_PERMISSIONS,
  "admin:users",
  "admin:audit",
  "admin:api-keys",
  "admin:settings",
  "admin:stats",
];

const MATRIX: Record<UserRole, ReadonlySet<Permission>> = {
  user: new Set(USER_PERMISSIONS),
  coach: new Set(COACH_PERMISSIONS),
  admin: new Set(ADMIN_PERMISSIONS),
};

export function permissionsFor(role: UserRole): ReadonlySet<Permission> {
  return MATRIX[role] ?? MATRIX.user;
}

export function can(role: UserRole, permission: Permission): boolean {
  return permissionsFor(role).has(permission);
}

/** Better Auth's 2FA flag is part of the authorization model for staff roles. */
export function requiresTwoFactor(role: UserRole): boolean {
  return role === "admin" || role === "coach";
}

/**
 * Whether the *session* proved a second factor.
 *
 * A registered passkey is not enough: a password-only login on an account that
 * happens to own a passkey must still be challenged. `mfaMethod` is recorded by
 * the session hook (passkey, totp, otp, backup, trusted).
 */
export function isMfaSatisfied(user: { role: UserRole; mfaMethod?: string }): boolean {
  if (!requiresTwoFactor(user.role)) return true;
  return Boolean(user.mfaMethod && user.mfaMethod !== "password");
}

/** Whether the account has at least one factor configured (for setup UI). */
export function hasMfaFactor(user: {
  role: UserRole;
  twoFactorEnabled?: boolean;
  hasPasskey?: boolean;
}): boolean {
  return !requiresTwoFactor(user.role) || Boolean(user.twoFactorEnabled || user.hasPasskey);
}
