import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/server/auth/betterAuth";

/**
 * Better Auth's own endpoints: sign-in, 2FA challenge and verification, session
 * retrieval, password reset, etc. The UI keeps calling the audited wrappers for
 * the main flows, but the library needs these routes for the 2FA state machine.
 */
export function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
