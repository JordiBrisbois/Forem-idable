// @vitest-environment node
import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";
import { cloneZoneResults, findReusableZone, recordCoveredZone } from "./scoutZones";

async function createUserAndJob(status = "completed", email = "zone@forem.test") {
  const user = await db.query<{ id: number }>(
    `INSERT INTO users (email, first_name, last_name, role)
     VALUES ($1,'Zone','Test','user') RETURNING id`,
    [email],
  );
  const job = await db.query<{ id: number }>(
    `INSERT INTO scout_jobs (user_id, status, query, lat, lon, radius, categories, total_steps, completed_steps)
     VALUES ($1, $2, 'Namur', '50.46', '4.86', 5000, '[]'::jsonb, 1, 1) RETURNING id`,
    [Number(user.rows[0].id), status],
  );
  return Number(job.rows[0].id);
}

describeWithDatabase("Scout zone reuse (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("finds a covered zone and clones its results", async () => {
    const sourceJobId = await createUserAndJob();
    await db.query(
      `INSERT INTO scout_results (job_id, name, type, email, website, company_id)
       VALUES ($1, 'Entreprise A', 'Boulangerie', 'a@example.test', 'https://a.test', NULL)`,
      [sourceJobId],
    );
    await recordCoveredZone({
      jobId: sourceJobId,
      lat: "50.46",
      lon: "4.86",
      radius: 6000,
      categories: ["bakery"],
      scrapeEmails: false,
    });

    const reusable = await findReusableZone({
      lat: "50.462",
      lon: "4.861",
      radius: 5000,
      categories: ["bakery"],
      scrapeEmails: false,
    });
    expect(reusable).toBe(sourceJobId);

    const targetJobId = await createUserAndJob("queued", "zone-target@forem.test");
    const copied = await cloneZoneResults(sourceJobId, targetJobId);
    expect(copied).toBe(1);

    const rows = await db.query<{ shared: boolean }>(
      `SELECT shared FROM scout_results WHERE job_id = $1`,
      [targetJobId],
    );
    expect(rows.rows[0]?.shared).toBe(true);
  });

  it("does not reuse a non-scraped zone when scraping is requested", async () => {
    const sourceJobId = await createUserAndJob();
    await recordCoveredZone({
      jobId: sourceJobId,
      lat: "50.46",
      lon: "4.86",
      radius: 5000,
      categories: ["bakery"],
      scrapeEmails: false,
    });

    await expect(
      findReusableZone({
        lat: "50.46",
        lon: "4.86",
        radius: 5000,
        categories: ["bakery"],
        scrapeEmails: true,
      }),
    ).resolves.toBeNull();
  });
});
