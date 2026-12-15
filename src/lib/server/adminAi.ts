import { db, ensureDatabase } from "@/lib/server/db";
import { cvAiConfig } from "@/lib/server/cv/config";
import { MAX_CV_PROFILES } from "@/lib/server/cv/repository";

export async function loadAdminAiOverview() {
  await ensureDatabase();
  const [plans, groups, usage, topUsers] = await Promise.all([
    db.query<{ plan: string; daily_limit: number; monthly_limit: number }>(
      `SELECT plan, daily_limit, monthly_limit FROM ai_plan_limits ORDER BY plan`,
    ),
    db.query<{
      id: number;
      name: string;
      cv_daily_limit: number | null;
      cv_monthly_limit: number | null;
      cv_monthly_pool: number | null;
    }>(
      `SELECT id, name, cv_daily_limit, cv_monthly_limit, cv_monthly_pool
       FROM coach_groups WHERE archived_at IS NULL ORDER BY name`,
    ),
    db.query<{ daily: string; monthly: string; cost: string }>(
      `SELECT
         COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::text AS daily,
         COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW()))::text AS monthly,
         COALESCE(SUM(cost_usd) FILTER (WHERE created_at >= date_trunc('month', NOW())), 0)::text
           AS cost
       FROM cv_usage`,
    ),
    db.query<{ email: string; count: string; cost: string }>(
      `SELECT u.email, COUNT(*)::text AS count, COALESCE(SUM(cu.cost_usd), 0)::text AS cost
       FROM cv_usage cu JOIN users u ON u.id = cu.user_id
       WHERE cu.created_at >= date_trunc('month', NOW())
       GROUP BY u.email ORDER BY COUNT(*) DESC LIMIT 10`,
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

export async function upsertAiPlanLimits(plan: string, dailyLimit: number, monthlyLimit: number) {
  await ensureDatabase();
  await db.query(
    `INSERT INTO ai_plan_limits (plan, daily_limit, monthly_limit, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (plan) DO UPDATE SET
       daily_limit = EXCLUDED.daily_limit,
       monthly_limit = EXCLUDED.monthly_limit,
       updated_at = NOW()`,
    [plan, dailyLimit, monthlyLimit],
  );
}

export async function updateAiGroupLimits(input: {
  groupId: number;
  dailyLimit: number | null;
  monthlyLimit: number | null;
  monthlyPool: number | null;
}) {
  await ensureDatabase();
  await db.query(
    `UPDATE coach_groups SET cv_daily_limit = $2, cv_monthly_limit = $3, cv_monthly_pool = $4
     WHERE id = $1`,
    [input.groupId, input.dailyLimit, input.monthlyLimit, input.monthlyPool],
  );
}

export async function findUserIdByEmail(email: string): Promise<number | null> {
  await ensureDatabase();
  const target = await db.query<{ id: number }>(
    `SELECT id FROM users WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
  const id = target.rows[0]?.id;
  return id === undefined || id === null ? null : Number(id);
}

export async function updateUserAiPlan(userId: number, plan: string) {
  await ensureDatabase();
  await db.query(`UPDATE users SET ai_plan = $2 WHERE id = $1`, [userId, plan]);
}

export async function deleteUserAiLimitOverride(userId: number) {
  await ensureDatabase();
  await db.query(`DELETE FROM cv_user_overrides WHERE user_id = $1`, [userId]);
}

export async function upsertUserAiLimitOverride(input: {
  userId: number;
  dailyLimit: number | null;
  monthlyLimit: number | null;
  reason: string;
  createdByUserId: number;
}) {
  await ensureDatabase();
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
    [input.userId, input.dailyLimit, input.monthlyLimit, input.reason, input.createdByUserId],
  );
}
