import { NextResponse } from "next/server";
import { z } from "zod";
import { withSessionHandler } from "@/lib/server/apiHandler";
import { db, ensureDatabase } from "@/lib/server/db";
import { cvAiConfig } from "@/lib/server/cv/config";
import { MAX_CV_PROFILES } from "@/lib/server/cv/repository";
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

async function loadAdminAi() {
  const [plans, groups, usage, topUsers] = await Promise.all([
    db.query<{ plan: string; daily_limit: number; monthly_limit: number }>(
      `SELECT plan, daily_limit, monthly_limit FROM ai_plan_limits ORDER BY plan`
    ),
    db.query<{
      id: number;
      name: string;
      cv_daily_limit: number | null;
      cv_monthly_limit: number | null;
      cv_monthly_pool: number | null;
    }>(
      `SELECT id, name, cv_daily_limit, cv_monthly_limit, cv_monthly_pool
       FROM coach_groups WHERE archived_at IS NULL ORDER BY name`
    ),
    db.query<{ daily: string; monthly: string; cost: string }>(
      `SELECT
         COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::text AS daily,
         COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW()))::text AS monthly,
         COALESCE(SUM(cost_usd) FILTER (WHERE created_at >= date_trunc('month', NOW())), 0)::text
           AS cost
       FROM cv_usage`
    ),
    db.query<{ email: string; count: string; cost: string }>(
      `SELECT u.email, COUNT(*)::text AS count, COALESCE(SUM(cu.cost_usd), 0)::text AS cost
       FROM cv_usage cu JOIN users u ON u.id = cu.user_id
       WHERE cu.created_at >= date_trunc('month', NOW())
       GROUP BY u.email ORDER BY COUNT(*) DESC LIMIT 10`
    ),
  ]);

  return {
    plans: plans.rows.map((row) => ({
      plan: row.plan,
      dailyLimit: Number(row.daily_limit),
      monthlyLimit: Number(row.monthly_limit),
    })),
    groups: groups.rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      dailyLimit: row.cv_daily_limit,
      monthlyLimit: row.cv_monthly_limit,
      monthlyPool: row.cv_monthly_pool,
    })),
    usage: {
      daily: Number(usage.rows[0]?.daily ?? 0),
      monthly: Number(usage.rows[0]?.monthly ?? 0),
      costUsd: Number(usage.rows[0]?.cost ?? 0),
    },
    topUsers: topUsers.rows.map((row) => ({
      email: row.email,
      count: Number(row.count),
      costUsd: Number(row.cost),
    })),
    hardCaps: {
      dailyPerUser: cvAiConfig.hardDailyPerUser,
      monthlyPerUser: cvAiConfig.hardMonthlyPerUser,
      globalDailyRequests: cvAiConfig.globalDailyRequests,
      globalMonthlyBudgetUsd: cvAiConfig.globalMonthlyBudgetUsd,
      maxCvProfiles: MAX_CV_PROFILES,
    },
  };
}

export const GET = withSessionHandler(
  {
    access: "admin",
    permission: "admin:settings",
    fallbackMessage: "Impossible de charger les limites IA.",
  },
  async () => NextResponse.json(await loadAdminAi())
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
    await ensureDatabase();

    if (body.kind === "plan") {
      const daily = Math.min(body.dailyLimit, cvAiConfig.hardDailyPerUser);
      const monthly = Math.min(body.monthlyLimit, cvAiConfig.hardMonthlyPerUser);
      await db.query(
        `INSERT INTO ai_plan_limits (plan, daily_limit, monthly_limit, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (plan) DO UPDATE SET
           daily_limit = EXCLUDED.daily_limit,
           monthly_limit = EXCLUDED.monthly_limit,
           updated_at = NOW()`,
        [body.plan, daily, monthly]
      );
      await recordAuditEvent({
        actorUserId: user.id,
        action: "ai_plan_limits_updated",
        payload: { plan: body.plan, dailyLimit: daily, monthlyLimit: monthly },
      });
    }

    if (body.kind === "group") {
      await db.query(
        `UPDATE coach_groups SET cv_daily_limit = $2, cv_monthly_limit = $3, cv_monthly_pool = $4
         WHERE id = $1`,
        [body.groupId, body.dailyLimit, body.monthlyLimit, body.monthlyPool]
      );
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
      const target = await db.query<{ id: number }>(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1)`,
        [body.userEmail]
      );
      const targetId = target.rows[0]?.id;
      if (!targetId) {
        return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
      }

      if (body.plan) {
        await db.query(`UPDATE users SET ai_plan = $2 WHERE id = $1`, [targetId, body.plan]);
      }

      if (body.dailyLimit == null && body.monthlyLimit == null) {
        await db.query(`DELETE FROM cv_user_overrides WHERE user_id = $1`, [targetId]);
      } else {
        const daily =
          body.dailyLimit == null
            ? null
            : Math.min(body.dailyLimit, cvAiConfig.hardDailyPerUser);
        const monthly =
          body.monthlyLimit == null
            ? null
            : Math.min(body.monthlyLimit, cvAiConfig.hardMonthlyPerUser);
        await db.query(
          `INSERT INTO cv_user_overrides
             (user_id, daily_limit, monthly_limit, reason, created_by_user_id, expires_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days', NOW())
           ON CONFLICT (user_id) DO UPDATE SET
             daily_limit = EXCLUDED.daily_limit,
             monthly_limit = EXCLUDED.monthly_limit,
             reason = EXCLUDED.reason,
             created_by_user_id = EXCLUDED.created_by_user_id,
             expires_at = NOW() + INTERVAL '30 days',
             updated_at = NOW()`,
          [targetId, daily, monthly, body.reason, user.id]
        );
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

    return NextResponse.json(await loadAdminAi());
  }
);
