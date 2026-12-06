// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import { createUser, describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";
import { listAdminAuditLogs, recordAuditEvent } from "./auditLog";

describeWithDatabase("audit log (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("records AI entitlement changes with actor and payload", async () => {
    const admin = await createUser({ role: "admin" });
    const target = await createUser();

    await recordAuditEvent({
      actorUserId: admin.id,
      action: "ai_user_entitlement_updated",
      targetUserId: target.id,
      payload: { plan: "premium", dailyLimit: 10 },
    });

    const logs = await listAdminAuditLogs(10);
    const entry = logs.find((log) => log.action === "ai_user_entitlement_updated");

    expect(entry).toBeTruthy();
    expect(Number(entry?.actor?.id)).toBe(admin.id);
    expect(Number(entry?.targetUser?.id)).toBe(target.id);
    expect(entry?.payload).toMatchObject({ plan: "premium", dailyLimit: 10 });
  });
});
