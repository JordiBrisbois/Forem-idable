import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { resetUserTwoFactor } from "@/lib/server/adminUsers";
import { recordAuthEvent } from "@/lib/server/auth/audit";

/**
 * Break-glass recovery: an administrator clears a staff member's second factor
 * after a lost device, revokes their sessions, and the audit table keeps both
 * facts. The user must re-enrol before using staff pages again.
 */
export const POST = withSessionHandler(
  {
    access: "admin",
    permission: "admin:users",
    fallbackMessage: "Réinitialisation de la 2FA impossible.",
  },
  async ({ user, params, request }) => {
    const targetId = Number(params.userId);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: "Utilisateur invalide." }, { status: 400 });
    }

    await resetUserTwoFactor(targetId);

    await recordAuthEvent({
      action: "auth_two_factor_disabled",
      actorUserId: user.id,
      targetUserId: targetId,
      request,
      meta: { via: "admin_reset" },
    });

    return NextResponse.json({ ok: true });
  },
);
