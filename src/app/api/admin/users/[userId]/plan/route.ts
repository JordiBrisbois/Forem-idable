import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { db, ensureDatabase } from "@/lib/server/db";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { parseRouteId } from "@/lib/server/routeParams";

const bodySchema = z.object({
  plan: z.enum(["standard", "premium"]),
});

export const PATCH = withSessionHandler(
  {
    access: "admin",
    permission: "admin:users",
    body: bodySchema,
    bodyErrorMessage: "Plan invalide.",
    fallbackMessage: "Mise à jour du plan impossible.",
  },
  async ({ user, body, params }) => {
    const userId = parseRouteId(params.userId as string);
    if (!userId) {
      return NextResponse.json({ error: "Utilisateur invalide." }, { status: 400 });
    }

    await ensureDatabase();
    const target = await db.query<{ ai_plan: string; email: string }>(
      `SELECT ai_plan, email FROM users WHERE id = $1`,
      [userId]
    );
    const current = target.rows[0];
    if (!current) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    await db.query(`UPDATE users SET ai_plan = $2 WHERE id = $1`, [userId, body.plan]);
    await recordAuditEvent({
      actorUserId: user.id,
      action: "ai_user_entitlement_updated",
      targetUserId: userId,
      payload: { fromPlan: current.ai_plan, toPlan: body.plan, source: "admin_users_table" },
    });

    return NextResponse.json({ ok: true, plan: body.plan });
  }
);
