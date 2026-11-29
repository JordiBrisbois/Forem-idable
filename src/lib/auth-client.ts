"use client";

import { createAuthClient } from "better-auth/react";
import { passkeyClient } from "@better-auth/passkey/client";

/**
 * Browser-side Better Auth client. It shares the cookies and base URL of the
 * current origin and adds the WebAuthn passkey actions.
 */
export const authClient = createAuthClient({
  plugins: [passkeyClient()],
});
