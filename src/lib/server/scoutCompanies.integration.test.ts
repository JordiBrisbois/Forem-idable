// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { describeWithDatabase, resetDatabase } from "@/lib/server/testFixtures";
import {
  addCompanyEmails,
  linkMissionCompany,
  normalizeDomain,
  upsertScoutCompany,
} from "./scoutCompanies";

describe("normalizeDomain", () => {
  it("strips protocol, www and path", () => {
    expect(normalizeDomain("https://www.Example.be/contact")).toBe("example.be");
    expect(normalizeDomain("example.be")).toBe("example.be");
    expect(normalizeDomain("")).toBeNull();
  });
});

describeWithDatabase("shared Scout companies (integration)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("upserts one company and its contacts", async () => {
    const first = await upsertScoutCompany({
      osmId: 101,
      name: "Boulangerie Test",
      website: "https://www.boulangerie.test/contact",
      emails: ["Contact@Boulangerie.test", "contact@boulangerie.test"],
    });
    const second = await upsertScoutCompany({
      osmId: 101,
      name: "Boulangerie Test rénovée",
      website: "https://www.boulangerie.test/contact",
    });

    expect(second).toBe(first);

    const companies = await db.query<{ name: string; domain: string }>(
      `SELECT name, domain FROM scout_companies WHERE osm_id = 101`,
    );
    expect(companies.rows).toEqual([
      { name: "Boulangerie Test rénovée", domain: "boulangerie.test" },
    ]);

    const contacts = await db.query<{ email: string }>(
      `SELECT email FROM scout_company_contacts WHERE company_id = $1 ORDER BY email`,
      [first],
    );
    expect(contacts.rows.map((row) => row.email)).toEqual(["contact@boulangerie.test"]);
  });

  it("adds emails and links a company to a mission", async () => {
    const companyId = await upsertScoutCompany({ osmId: 102, name: "Entreprise Test" });
    await addCompanyEmails(companyId, ["hello@entreprise.test"], "scrape");

    const user = await db.query<{ id: number }>(
      `INSERT INTO users (email, first_name, last_name, role)
       VALUES ('scout@forem.test','Scout','Test','user') RETURNING id`,
    );
    const job = await db.query<{ id: number }>(
      `INSERT INTO scout_jobs (user_id, status, query, lat, lon, radius)
       VALUES ($1, 'completed', 'Namur', '50.46', '4.86', 5000) RETURNING id`,
      [Number(user.rows[0].id)],
    );

    await linkMissionCompany(Number(job.rows[0].id), companyId);

    const links = await db.query(
      `SELECT 1 FROM scout_mission_companies WHERE job_id = $1 AND company_id = $2`,
      [Number(job.rows[0].id), companyId],
    );
    expect(links.rows).toHaveLength(1);

    const contacts = await db.query<{ email: string }>(
      `SELECT email FROM scout_company_contacts WHERE company_id = $1`,
      [companyId],
    );
    expect(contacts.rows.map((row) => row.email)).toContain("hello@entreprise.test");
  });
});
