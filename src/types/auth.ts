export type UserRole = "user" | "coach" | "admin";

export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  /** Better Auth flag; mandatory for coach/admin, optional for users. */
  twoFactorEnabled?: boolean;
  /** At least one passkey is registered for this account. */
  hasPasskey?: boolean;
  /** How the current session authenticated: password, passkey, totp, otp, backup, trusted. */
  mfaMethod?: string;
}
