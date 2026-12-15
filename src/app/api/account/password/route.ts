import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth/betterAuth";
import { revokeTrustedDevices } from "@/lib/server/auth/trustedDevices";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { withAuthCookies } from "@/lib/server/auth/http";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { passwordUpdateSchema } from "@/lib/server/requestSchemas";

export const PATCH = withSessionHandler(
  {
    access: "user",
    body: passwordUpdateSchema,
    fallbackMessage: "Mise à jour du mot de passe impossible.",
  },
  async ({ user, body, request }) => {
    try {
      const result = (await getAuth().api.changePassword({
        body: {
          currentPassword: body.currentPassword,
          newPassword: body.password,
          revokeOtherSessions: true,
        },
        headers: await headers(),
        returnHeaders: true,
      })) as { headers?: Headers };

      await revokeTrustedDevices(user.id);

      await recordAuthEvent({
        action: "auth_password_changed",
        actorUserId: user.id,
        request,
        meta: { via: "account" },
      });

      return withAuthCookies(NextResponse.json({ ok: true }), result.headers);
    } catch {
      return NextResponse.json({ error: "Mot de passe actuel incorrect." }, { status: 400 });
    }
  },
);
