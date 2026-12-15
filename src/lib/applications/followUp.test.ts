import { describe, expect, it } from "vitest";
import { isApplicationFollowUpDue, isFollowUpEnabled, isFollowUpPending } from "./followUp";

const NOW = new Date("2026-12-15T12:00:00.000Z");

describe("follow-up helpers", () => {
  it("treats in-progress and follow-up statuses as pending", () => {
    expect(isFollowUpPending("in_progress")).toBe(true);
    expect(isFollowUpPending("follow_up")).toBe(true);
    expect(isFollowUpPending("interview")).toBe(false);
    expect(isFollowUpPending("accepted")).toBe(false);
    expect(isFollowUpPending("rejected")).toBe(false);
  });

  it("keeps follow-up enabled unless explicitly disabled", () => {
    expect(isFollowUpEnabled({})).toBe(true);
    expect(isFollowUpEnabled({ followUpEnabled: true })).toBe(true);
    expect(isFollowUpEnabled({ followUpEnabled: false })).toBe(false);
  });

  it("is due when pending, enabled and the deadline is reached", () => {
    const base = { status: "in_progress" as const, followUpEnabled: true };
    expect(
      isApplicationFollowUpDue({ ...base, followUpDueAt: "2026-12-15T11:00:00.000Z" }, NOW),
    ).toBe(true);
    expect(
      isApplicationFollowUpDue({ ...base, followUpDueAt: "2026-12-16T11:00:00.000Z" }, NOW),
    ).toBe(false);
    expect(
      isApplicationFollowUpDue(
        {
          status: "in_progress",
          followUpEnabled: false,
          followUpDueAt: "2026-12-15T11:00:00.000Z",
        },
        NOW,
      ),
    ).toBe(false);
    expect(
      isApplicationFollowUpDue(
        { status: "rejected", followUpEnabled: true, followUpDueAt: "2026-12-15T11:00:00.000Z" },
        NOW,
      ),
    ).toBe(false);
    expect(
      isApplicationFollowUpDue(
        { status: "in_progress", followUpEnabled: true, followUpDueAt: "not-a-date" },
        NOW,
      ),
    ).toBe(false);
  });
});
