import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { setAdminUserPlan } from "@/lib/server/adminUsers";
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

    const updated = await setAdminUserPlan(userId, body.plan);
    if (!updated) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    await recordAuditEvent({
      actorUserId: user.id,
      action: "ai_user_entitlement_updated",
      targetUserId: userId,
      payload: { fromPlan: updated.previousPlan, toPlan: body.plan, source: "admin_users_table" },
    });

    return NextResponse.json({ ok: true, plan: body.plan });
  },
);
