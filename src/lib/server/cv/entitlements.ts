import "server-only";
import { db, ensureDatabase } from "@/lib/server/db";
import { isAdmin, isCoach } from "@/lib/authz";
import type { UserRole } from "@/types/auth";
import { cvAiConfig } from "./config";

export interface QuotaWindow {
  used: number;
  limit: number;
  remaining: number;
}

export interface ResolvedCvQuota {
  plan: string;
  source: string;
  daily: QuotaWindow;
  monthly: QuotaWindow;
  hardCapped: boolean;
  globalBlocked: boolean;
}

interface GroupLimit {
  id: number;
  name: string;
  daily: number | null;
  monthly: number | null;
  pool: number | null;
  usedThisMonth: number;
}

function window(used: number, limit: number): QuotaWindow {
  return { used, limit, remaining: Math.max(0, limit - used) };
}

/**
 * One place decides a user's AI entitlement.
 *
 * Precedence: active per-user override > plan vs. group grants (most permissive)
 * > hard env cap. Global daily requests and monthly budget are absolute: when
 * either is exhausted every user gets zero remaining, including admins.
 */
export async function resolveCvQuota(userId: number): Promise<ResolvedCvQuota> {
  await ensureDatabase();

  const [userResult, usageResult, globalResult] = await Promise.all([
    db.query<{
      role: string;
      ai_plan: string;
      plan_daily: number | null;
      plan_monthly: number | null;
      override_daily: number | null;
      override_monthly: number | null;
    }>(
      `SELECT u.role, u.ai_plan,
              p.daily_limit AS plan_daily, p.monthly_limit AS plan_monthly,
              o.daily_limit AS override_daily, o.monthly_limit AS override_monthly
       FROM users u
       LEFT JOIN ai_plan_limits p ON p.plan = u.ai_plan
       LEFT JOIN cv_user_overrides o
         ON o.user_id = u.id AND (o.expires_at IS NULL OR o.expires_at > NOW())
       WHERE u.id = $1`,
      [userId],
    ),
    db.query<{ daily: string; monthly: string; month_cost: string }>(
      `SELECT
         COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::text AS daily,
         COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW()))::text AS monthly,
         COALESCE(SUM(cost_usd) FILTER (WHERE created_at >= date_trunc('month', NOW())), 0)::text
           AS month_cost
       FROM cv_usage WHERE user_id = $1`,
      [userId],
    ),
    db.query<{ daily: string; month_cost: string }>(
      `SELECT
         COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::text AS daily,
         COALESCE(SUM(cost_usd) FILTER (WHERE created_at >= date_trunc('month', NOW())), 0)::text
           AS month_cost
       FROM cv_usage`,
    ),
  ]);

  const user = userResult.rows[0];
  if (!user) throw new Error("Utilisateur introuvable.");

  const groupsResult = await db.query<{
    id: number;
    name: string;
    cv_daily_limit: number | null;
    cv_monthly_limit: number | null;
    cv_monthly_pool: number | null;
    used_this_month: string;
  }>(
    `SELECT g.id, g.name, g.cv_daily_limit, g.cv_monthly_limit, g.cv_monthly_pool,
            (
              SELECT COUNT(*)::text FROM cv_usage cu
              JOIN coach_group_members gm2 ON gm2.user_id = cu.user_id
              WHERE gm2.group_id = g.id
                AND cu.created_at >= date_trunc('month', NOW())
            ) AS used_this_month
     FROM coach_group_members gm
     JOIN coach_groups g ON g.id = gm.group_id
     WHERE gm.user_id = $1 AND g.archived_at IS NULL`,
    [userId],
  );

  const groups: GroupLimit[] = groupsResult.rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    daily: row.cv_daily_limit,
    monthly: row.cv_monthly_limit,
    pool: row.cv_monthly_pool,
    usedThisMonth: Number(row.used_this_month),
  }));

  const planKey =
    user.ai_plan ||
    (isAdmin(user.role as UserRole)
      ? "admin"
      : isCoach(user.role as UserRole)
        ? "coach"
        : "standard");
  const planDaily = Number(user.plan_daily ?? 3);
  const planMonthly = Number(user.plan_monthly ?? 15);

  // A group only grants while its shared pool is not exhausted. If every group
  // pool is exhausted, fall back to the plan rather than blocking the account.
  const availableGroups = groups.filter(
    (group) => group.pool === null || group.usedThisMonth < group.pool,
  );
  const groupDaily = availableGroups.reduce((max, group) => Math.max(max, group.daily ?? 0), 0);
  const groupMonthly = availableGroups.reduce((max, group) => Math.max(max, group.monthly ?? 0), 0);

  let dailyLimit = Math.max(planDaily, groupDaily);
  let monthlyLimit = Math.max(planMonthly, groupMonthly);
  let source = groupDaily > planDaily ? "Groupe" : `Plan ${planKey}`;

  if (user.override_daily !== null || user.override_monthly !== null) {
    dailyLimit = Number(user.override_daily ?? planDaily);
    monthlyLimit = Number(user.override_monthly ?? planMonthly);
    source = "Dérogation individuelle";
  }

  const hardDaily = Math.min(dailyLimit, cvAiConfig.hardDailyPerUser);
  const hardMonthly = Math.min(monthlyLimit, cvAiConfig.hardMonthlyPerUser);
  const hardCapped = hardDaily !== dailyLimit || hardMonthly !== monthlyLimit;

  const globalDailyUsed = Number(globalResult.rows[0]?.daily ?? 0);
  const globalMonthCost = Number(globalResult.rows[0]?.month_cost ?? 0);
  const globalBlocked =
    globalDailyUsed >= cvAiConfig.globalDailyRequests ||
    globalMonthCost >= cvAiConfig.globalMonthlyBudgetUsd;

  const dailyUsed = Number(usageResult.rows[0]?.daily ?? 0);
  const monthlyUsed = Number(usageResult.rows[0]?.monthly ?? 0);

  return {
    plan: planKey,
    source,
    daily: window(dailyUsed, globalBlocked ? 0 : hardDaily),
    monthly: window(monthlyUsed, globalBlocked ? 0 : hardMonthly),
    hardCapped,
    globalBlocked,
  };
}
