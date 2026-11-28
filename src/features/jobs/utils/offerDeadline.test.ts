import { describe, expect, it } from "vitest";
import { getOfferDeadline } from "./offerDeadline";
import type { OfferDetails } from "@/types/offerDetails";

function detailsWith(date: string): OfferDetails {
  return {
    source: "forem-detail-api",
    highlights: [{ label: "Date de fin de diffusion", value: date }],
    sections: [],
  };
}

const now = new Date("2026-11-28T10:00:00Z");

describe("getOfferDeadline", () => {
  it("counts the remaining days from the Forem date format", () => {
    expect(getOfferDeadline(detailsWith("24/12/2026"), now)).toMatchObject({
      date: "2026-12-24",
      daysLeft: 26,
      urgent: false,
      label: "Clôture dans 26 j",
    });
  });

  it("flags a closing within a week as urgent", () => {
    expect(getOfferDeadline(detailsWith("02/12/2026"), now)).toMatchObject({
      daysLeft: 4,
      urgent: true,
      label: "Clôture dans 4 j",
    });
  });

  it("says today and tomorrow explicitly", () => {
    expect(getOfferDeadline(detailsWith("28/11/2026"), now)?.label).toBe("Dernier jour");
    expect(getOfferDeadline(detailsWith("29/11/2026"), now)?.label).toBe("Clôture demain");
  });

  it("reports an expired offer", () => {
    expect(getOfferDeadline(detailsWith("20/11/2026"), now)).toMatchObject({
      expired: true,
      label: "Offre clôturée",
    });
  });

  it("accepts an ISO date and returns null without a deadline", () => {
    expect(getOfferDeadline(detailsWith("2026-12-10"), now)?.date).toBe("2026-12-10");
    expect(getOfferDeadline({ source: "mirror", highlights: [], sections: [] }, now)).toBeNull();
    expect(getOfferDeadline(null, now)).toBeNull();
  });
});
