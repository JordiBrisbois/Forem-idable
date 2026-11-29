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

export function isTwoFactorSatisfied(user: {
  role: UserRole;
  twoFactorEnabled?: boolean;
}): boolean {
  return !requiresTwoFactor(user.role) || Boolean(user.twoFactorEnabled);
}
