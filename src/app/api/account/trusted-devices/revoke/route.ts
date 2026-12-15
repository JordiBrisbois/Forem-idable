import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { revokeTrustedDevices } from "@/lib/server/auth/trustedDevices";
import { recordAuthEvent } from "@/lib/server/auth/audit";

/** Better Auth's default cookie prefix, used for the trusted-device cookie. */
const TRUST_COOKIE = "better-auth.trust_device";
const SECURE_TRUST_COOKIE = `__Secure-${TRUST_COOKIE}`;

/**
 * Forget the "remember this device" marks for the current account.
 *
 * The trusted-device records are verification rows whose value is the user id;
 * deleting them plus expiring the cookie forces the next login to ask for a code.
 */
export const POST = withSessionHandler(
  {
    access: "user",
    fallbackMessage: "Révocation des appareils de confiance impossible.",
  },
  async ({ user, request }) => {
    await revokeTrustedDevices(user.id);

    const cookieStore = await cookies();
    cookieStore.delete(TRUST_COOKIE);
    cookieStore.set(SECURE_TRUST_COOKIE, "", {
      expires: new Date(0),
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "lax",
    });

    await recordAuthEvent({
      action: "auth_trusted_device_revoked",
      actorUserId: user.id,
      request,
      meta: { via: "account" },
    });

    return NextResponse.json({ ok: true });
  },
);
