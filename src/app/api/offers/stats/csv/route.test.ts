import { describe, expect, it, vi } from "vitest";

const { getOfferStatsCached } = vi.hoisted(() => ({ getOfferStatsCached: vi.fn() }));

vi.mock("@/lib/server/stats/repository", () => ({ getOfferStatsCached }));

import { GET } from "./route";

const snapshot = {
  day: "2026-11-30",
  totalOffers: 10,
  newOffers: 1,
  publishedOffers: 2,
  expiringSoon: 0,
  byContract: { CDI: 6, CDD: 4 },
  byRegime: { "Temps plein": 10 },
  byRegion: { Wallonie: 10 },
  bySector: { informatique: 5 },
  byLanguage: { francais: 10 },
  byCommune: { Namur: 5 },
  topEmployers: [{ name: "ACME, Inc.", count: 3 }],
  languagesByRegion: [],
  detailsCached: 4,
  computedAt: "2026-11-30T08:00:00.000Z",
};

function request() {
  return new Request("https://app.test/api/offers/stats/csv");
}

describe("stats CSV", () => {
  it("exports the aggregates with escaped labels", async () => {
    getOfferStatsCached.mockResolvedValueOnce({ snapshot, history: [] });

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-disposition")).toContain("2026-11-30.csv");

    const csv = await response.text();
    expect(csv.split("\n")[0]).toBe("section,label,count,share");
    expect(csv).toContain('contrat,CDI,6,"60,0 %"');
    expect(csv).toContain('employeur,"ACME, Inc.",3,"30,0 %"');
  });

  it("returns 503 without a snapshot", async () => {
    getOfferStatsCached.mockResolvedValueOnce({ snapshot: null, history: [] });

    const response = await GET(request());

    expect(response.status).toBe(503);
  });
});
