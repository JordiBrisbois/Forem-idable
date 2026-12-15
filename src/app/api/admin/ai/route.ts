import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { cvAiConfig } from "@/lib/server/cv/config";
import {
  deleteUserAiLimitOverride,
  findUserIdByEmail,
  loadAdminAiOverview,
  updateAiGroupLimits,
  updateUserAiPlan,
  upsertAiPlanLimits,
  upsertUserAiLimitOverride,
} from "@/lib/server/adminAi";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { notifyAdminResourceChanged } from "@/lib/server/realtimePublishers";

const planSchema = z.object({
  kind: z.literal("plan"),
  plan: z.string().min(1).max(40),
  dailyLimit: z.number().int().min(1).max(10_000),
  monthlyLimit: z.number().int().min(1).max(100_000),
});

const groupSchema = z.object({
  kind: z.literal("group"),
  groupId: z.number().int().positive(),
  dailyLimit: z.number().int().min(1).max(10_000).nullable(),
  monthlyLimit: z.number().int().min(1).max(100_000).nullable(),
  monthlyPool: z.number().int().min(1).max(1_000_000).nullable(),
});

const userSchema = z.object({
  kind: z.literal("user"),
  userEmail: z.email(),
  plan: z.enum(["standard", "premium", "coach", "admin"]).optional(),
  dailyLimit: z.number().int().min(1).max(10_000).nullable().optional(),
  monthlyLimit: z.number().int().min(1).max(100_000).nullable().optional(),
  reason: z.string().trim().max(200).default(""),
});

const bodySchema = z.discriminatedUnion("kind", [planSchema, groupSchema, userSchema]);

export const GET = withSessionHandler(
  {
    access: "admin",
    permission: "admin:settings",
    fallbackMessage: "Impossible de charger les limites IA.",
  },
  async () => NextResponse.json(await loadAdminAiOverview()),
);

export const PATCH = withSessionHandler(
  {
    access: "admin",
    permission: "admin:settings",
    body: bodySchema,
    bodyErrorMessage: "Limites invalides.",
    fallbackMessage: "Impossible d'enregistrer les limites IA.",
  },
  async ({ user, body }) => {
    if (body.kind === "plan") {
      const daily = Math.min(body.dailyLimit, cvAiConfig.hardDailyPerUser);
      const monthly = Math.min(body.monthlyLimit, cvAiConfig.hardMonthlyPerUser);
      await upsertAiPlanLimits(body.plan, daily, monthly);
      await recordAuditEvent({
        actorUserId: user.id,
        action: "ai_plan_limits_updated",
        payload: { plan: body.plan, dailyLimit: daily, monthlyLimit: monthly },
      });
    }

    if (body.kind === "group") {
      await updateAiGroupLimits({
        groupId: body.groupId,
        dailyLimit: body.dailyLimit,
        monthlyLimit: body.monthlyLimit,
        monthlyPool: body.monthlyPool,
      });
      await recordAuditEvent({
        actorUserId: user.id,
        action: "ai_group_limits_updated",
        groupId: body.groupId,
        payload: {
          dailyLimit: body.dailyLimit,
          monthlyLimit: body.monthlyLimit,
          monthlyPool: body.monthlyPool,
        },
      });
    }

    if (body.kind === "user") {
      const targetId = await findUserIdByEmail(body.userEmail);
      if (!targetId) {
        return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
      }

      if (body.plan) {
        await updateUserAiPlan(targetId, body.plan);
      }

      if (body.dailyLimit == null && body.monthlyLimit == null) {
        await deleteUserAiLimitOverride(targetId);
      } else {
        const daily =
          body.dailyLimit == null ? null : Math.min(body.dailyLimit, cvAiConfig.hardDailyPerUser);
        const monthly =
          body.monthlyLimit == null
            ? null
            : Math.min(body.monthlyLimit, cvAiConfig.hardMonthlyPerUser);
        await upsertUserAiLimitOverride({
          userId: targetId,
          dailyLimit: daily,
          monthlyLimit: monthly,
          reason: body.reason,
          createdByUserId: user.id,
        });
      }
      await recordAuditEvent({
        actorUserId: user.id,
        action: "ai_user_entitlement_updated",
        targetUserId: targetId,
        payload: {
          plan: body.plan ?? null,
          dailyLimit: body.dailyLimit,
          monthlyLimit: body.monthlyLimit,
          reason: body.reason,
        },
      });
    }

    void notifyAdminResourceChanged("ai");

    return NextResponse.json(await loadAdminAiOverview());
  },
);
