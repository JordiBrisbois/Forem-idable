// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import {
  addGroupMember,
  createCoachGroup,
  createUser,
  describeWithDatabase,
  resetDatabase,
} from "@/lib/server/testFixtures";
import { resolveCvQuota } from "./entitlements";

describeWithDatabase("CV entitlements (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("uses the plan, then the most permissive group, then an override", async () => {
    const user = await createUser();
    const coach = await createUser({ role: "coach" });

    expect((await resolveCvQuota(user.id)).daily.limit).toBe(3);

    await db.query(`UPDATE users SET ai_plan = 'premium' WHERE id = $1`, [user.id]);
    expect((await resolveCvQuota(user.id)).daily.limit).toBe(10);

    const groupId = await createCoachGroup({ createdBy: coach, name: "Promo" });
    await db.query(
      `UPDATE coach_groups SET cv_daily_limit = 20, cv_monthly_limit = 80 WHERE id = $1`,
      [groupId],
    );
    await addGroupMember(groupId, user.id);
    const withGroup = await resolveCvQuota(user.id);
    expect(withGroup.daily.limit).toBe(20);
    expect(withGroup.source).toContain("Groupe");

    await db.query(
      `INSERT INTO cv_user_overrides (user_id, daily_limit, monthly_limit, reason)
       VALUES ($1, 999, 9999, 'test')`,
      [user.id],
    );
    const override = await resolveCvQuota(user.id);
    expect(override.daily.limit).toBe(50);
    expect(override.monthly.limit).toBe(500);
    expect(override.source).toBe("Dérogation individuelle");
    expect(override.hardCapped).toBe(true);
  });

  it("falls back to the plan when a group pool is exhausted", async () => {
    const user = await createUser();
    const coach = await createUser({ role: "coach" });
    const groupId = await createCoachGroup({ createdBy: coach, name: "Pool" });
    await db.query(
      `UPDATE coach_groups
       SET cv_daily_limit = 20, cv_monthly_limit = 80, cv_monthly_pool = 1
       WHERE id = $1`,
      [groupId],
    );
    await addGroupMember(groupId, user.id);
    await db.query(`INSERT INTO cv_usage (user_id, offer_id) VALUES ($1, '1')`, [user.id]);

    const quota = await resolveCvQuota(user.id);
    expect(quota.daily.limit).toBe(3);
    expect(quota.monthly.limit).toBe(15);
  });
});
