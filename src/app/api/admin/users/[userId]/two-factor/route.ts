import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { recordAuthEvent } from "@/lib/server/auth/audit";
import { ensureDatabase, orm } from "@/lib/server/db";
import { authSessions, authTwoFactor, authVerifications, users } from "@/lib/server/schema";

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
    await ensureDatabase();
    if (!orm) throw new Error("Database unavailable");

    const targetId = Number(params.userId);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: "Utilisateur invalide." }, { status: 400 });
    }

    await orm.transaction(async (tx) => {
      await tx.delete(authTwoFactor).where(eq(authTwoFactor.userId, targetId));
      await tx
        .update(users)
        .set({ twoFactorEnabled: false, updatedAt: new Date() })
        .where(eq(users.id, targetId));
      await tx.delete(authSessions).where(eq(authSessions.userId, targetId));
      await tx.delete(authVerifications).where(eq(authVerifications.value, String(targetId)));
    });

    await recordAuthEvent({
      action: "auth_two_factor_disabled",
      actorUserId: user.id,
      targetUserId: targetId,
      request,
      meta: { via: "admin_reset" },
    });

    return NextResponse.json({ ok: true });
  }
);
