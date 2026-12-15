import { describe, expect, it } from "vitest";
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_OPTIONS,
  applicationStatusLabel,
} from "./applicationStatus";

describe("application status helpers", () => {
  it("exposes one ordered source for labels and options", () => {
    expect(APPLICATION_STATUS_OPTIONS.map((option) => option.value)).toEqual([
      "in_progress",
      "follow_up",
      "interview",
      "accepted",
      "rejected",
    ]);
    expect(APPLICATION_STATUS_OPTIONS[0]).toEqual({
      value: "in_progress",
      label: APPLICATION_STATUS_LABELS.in_progress,
    });
  });

  it("labels known statuses and falls back to the default", () => {
    expect(applicationStatusLabel("accepted")).toBe("Acceptée");
    expect(applicationStatusLabel("rejected")).toBe("Refusée");
    expect(applicationStatusLabel("unknown" as never)).toBe("En cours");
  });
});
