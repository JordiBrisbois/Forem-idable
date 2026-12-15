// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import {
  addGroupMember,
  createCoachGroup,
  createUser,
  describeWithDatabase,
  resetDatabase,
} from "@/lib/server/testFixtures";
import { buildCoachExport } from "./export";

describeWithDatabase("coach export (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("builds an Excel workbook and a CSV for a cohort", async () => {
    const admin = await createUser({ role: "admin" });
    const member = await createUser({ firstName: "Camille", lastName: "Rousseau" });
    const group = await createCoachGroup({ createdBy: admin, name: "Promo 2026" });
    await addGroupMember(group, member.id);

    const excel = await buildCoachExport({
      actor: admin,
      cohortId: group,
      format: "xlsx",
    });
    expect(excel.rowCount).toBe(1);
    expect(excel.cohortName).toBe("Promo 2026");
    expect(Buffer.isBuffer(excel.body)).toBe(true);
    expect((excel.body as Buffer).length).toBeGreaterThan(1000);

    const csv = await buildCoachExport({
      actor: admin,
      cohortId: group,
      format: "csv",
    });
    expect(csv.fileName.endsWith(".csv")).toBe(true);
    expect(csv.body).toContain("Camille Rousseau");
  });
});
