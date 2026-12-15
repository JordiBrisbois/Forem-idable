import { APIError } from "better-auth/api";

/**
 * A 4xx Better Auth error is an expected outcome (bad credentials, expired
 * reset token, ...). Anything else is an infrastructure failure that must be
 * logged and captured instead of being disguised as a normal login failure.
 */
export function isExpectedAuthApiError(error: unknown): boolean {
  return error instanceof APIError && error.statusCode >= 400 && error.statusCode < 500;
}
