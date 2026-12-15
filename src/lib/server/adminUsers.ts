import { eq } from "drizzle-orm";
import { db, ensureDatabase, orm } from "@/lib/server/db";
import { authSessions, authTwoFactor, authVerifications, users } from "@/lib/server/schema";
import type { UserRole } from "@/types/auth";

export interface AdminUserTarget {
  id: number;
  role: UserRole;
  email: string;
}

export async function getAdminUserTarget(userId: number): Promise<AdminUserTarget | null> {
  await ensureDatabase();
  const result = await db.query<{ id: number; role: UserRole; email: string }>(
    `SELECT id, role, email FROM users WHERE id = $1 LIMIT 1`,
    [userId],
  );
  const row = result.rows[0];
  return row ? { id: Number(row.id), role: row.role, email: row.email } : null;
}

export async function setAdminUserPlan(
  userId: number,
  plan: string,
): Promise<{ previousPlan: string; email: string } | null> {
  await ensureDatabase();
  const result = await db.query<{ ai_plan: string; email: string }>(
    `SELECT ai_plan, email FROM users WHERE id = $1`,
    [userId],
  );
  const current = result.rows[0];
  if (!current) return null;

  await db.query(`UPDATE users SET ai_plan = $2 WHERE id = $1`, [userId, plan]);
  return { previousPlan: current.ai_plan, email: current.email };
}

/** Break-glass recovery: clears the second factor and revokes every session. */
export async function resetUserTwoFactor(targetId: number): Promise<void> {
  await ensureDatabase();
  if (!orm) throw new Error("Database unavailable");

  await orm.transaction(async (tx) => {
    await tx.delete(authTwoFactor).where(eq(authTwoFactor.userId, targetId));
    await tx
      .update(users)
      .set({ twoFactorEnabled: false, updatedAt: new Date() })
      .where(eq(users.id, targetId));
    await tx.delete(authSessions).where(eq(authSessions.userId, targetId));
    await tx.delete(authVerifications).where(eq(authVerifications.value, String(targetId)));
  });
}
