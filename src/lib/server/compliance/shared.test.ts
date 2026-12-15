import { describe, expect, it } from "vitest";
import {
  mapAdminDeletionRequestSummary,
  mapDeletionRequestSummary,
  mapLegalHoldSummary,
  normalizeDataExportStatus,
  normalizeDeletionStatus,
  normalizeLegalHoldTargetType,
  toIso,
} from "./shared";

describe("compliance shared mapping", () => {
  it("normalizes statuses and target types to the allowed set", () => {
    expect(normalizeDataExportStatus("completed")).toBe("completed");
    expect(normalizeDataExportStatus("failed")).toBe("failed");
    expect(normalizeDataExportStatus("weird")).toBe("pending");

    expect(normalizeDeletionStatus("approved")).toBe("approved");
    expect(normalizeDeletionStatus("cancelled")).toBe("cancelled");
    expect(normalizeDeletionStatus("unknown")).toBe("pending");

    expect(normalizeLegalHoldTargetType("conversation")).toBe("conversation");
    expect(normalizeLegalHoldTargetType("application")).toBe("application");
    expect(normalizeLegalHoldTargetType("other")).toBe("user");
  });

  it("converts dates and nulls safely", () => {
    expect(toIso(null)).toBeNull();
    expect(toIso("2026-01-01T00:00:00.000Z")).toBe("2026-01-01T00:00:00.000Z");
    expect(toIso(new Date("2026-01-01T00:00:00.000Z"))).toBe("2026-01-01T00:00:00.000Z");
  });

  it("maps deletion rows with user details for admin views", () => {
    const row = {
      id: 3,
      status: "pending",
      reason: "gdpr",
      requested_at: "2026-01-01T00:00:00.000Z",
      reviewed_at: null,
      completed_at: null,
      cancelled_at: null,
      review_note: null,
      user_id: 7,
      user_email: "person@example.test",
      user_first_name: "Ada",
      user_last_name: "Lovelace",
      user_role: "coach",
    };

    const summary = mapAdminDeletionRequestSummary(row);

    expect(summary).toMatchObject({
      id: 3,
      status: "pending",
      reason: "gdpr",
      user: {
        id: 7,
        email: "person@example.test",
        firstName: "Ada",
        lastName: "Lovelace",
        role: "coach",
      },
    });
    expect(mapDeletionRequestSummary(row).reviewNote).toBeNull();
  });

  it("maps legal hold rows to camelCase", () => {
    expect(
      mapLegalHoldSummary({
        id: 1,
        target_type: "user",
        target_id: 9,
        reason: "litigation",
        created_at: "2026-01-01T00:00:00.000Z",
        released_at: null,
      }),
    ).toEqual({
      id: 1,
      targetType: "user",
      targetId: 9,
      reason: "litigation",
      createdAt: "2026-01-01T00:00:00.000Z",
      releasedAt: null,
    });
  });
});
