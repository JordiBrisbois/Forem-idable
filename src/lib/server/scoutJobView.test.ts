import { describe, expect, it } from "vitest";
import { toScoutJob } from "./scoutJobView";

describe("toScoutJob", () => {
  it("maps SQL columns to the client contract", () => {
    const job = toScoutJob({
      id: 7,
      status: "completed",
      query: "Namur",
      lat: "50.46",
      lon: "4.86",
      radius: 5000,
      categories: '["bakery","butcher"]',
      scrape_emails: true,
      total_steps: 3,
      completed_steps: 3,
      result_count: 42,
      error_message: null,
      created_at: "2026-01-01T10:00:00Z",
      completed_at: "2026-01-01T10:05:00Z",
    });

    expect(job).toMatchObject({
      id: 7,
      categories: ["bakery", "butcher"],
      scrapeEmails: true,
      totalSteps: 3,
      resultCount: 42,
      createdAt: "2026-01-01T10:00:00Z",
    });
  });
});
