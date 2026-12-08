import { render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { getOfferStatsCached, refreshOfferStats } = vi.hoisted(() => ({
  getOfferStatsCached: vi.fn(),
  refreshOfferStats: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/stats",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/server/stats/repository", () => ({
  getOfferStatsCached,
  refreshOfferStats,
}));

import StatsPage from "./page";

const history = Array.from({ length: 30 }, (_, index) => ({
  day: `2026-11-${String(index + 1).padStart(2, "0")}`,
  newOffers: 5,
  publishedOffers: 10,
  totalOffers: 100,
}));

const snapshot = {
  day: "2026-11-30",
  totalOffers: 24000,
  newOffers: 120,
  publishedOffers: 300,
  expiringSoon: 42,
  byContract: { CDI: 10000, CDD: 4000, INTERIM: 8000, STAGE: 500 },
  byRegime: { "Temps plein": 20000 },
  byRegion: { Wallonie: 12000, Flandre: 8000, "Bruxelles-Capitale": 4000 },
  bySector: { informatique: 5000, construction: 3000 },
  byJobFamily: { informatique: 4000, construction: 2500, sante: 1200 },
  byLanguage: { francais: 18000, neerlandais: 6000 },
  byCommune: { namur: 900, liege: 1200 },
  topEmployers: [{ name: "ACME", count: 1200 }],
  languagesByRegion: [
    {
      region: "Wallonie",
      total: 12000,
      languages: [{ key: "francais", count: 11000 }, { key: "neerlandais", count: 3000 }],
    },
  ],
  detailsCached: 180,
  computedAt: "2026-11-30T08:00:00.000Z",
};

describe("stats page", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  beforeEach(() => {
    vi.clearAllMocks();
    getOfferStatsCached.mockResolvedValue({ snapshot, history });
    refreshOfferStats.mockResolvedValue(snapshot);
  });

  it("shows the headline numbers and the main sections", async () => {
    render(await StatsPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole("heading", { name: /le marché du travail en chiffres/i })
    ).toBeVisible();
    expect(screen.getByText("Offres ouvertes")).toBeVisible();
    expect(screen.getByText("Types de contrat")).toBeVisible();
    expect(screen.getByText("Secteurs qui recrutent")).toBeVisible();
    expect(screen.getByText("Familles de métiers qui recrutent")).toBeVisible();
    expect(screen.getByText("Langues demandées, par région")).toBeVisible();
    expect(screen.getByText("Qui publie le plus d'offres")).toBeVisible();
    expect(screen.getByText("Méthode et limites")).toBeVisible();
  });

  it("builds a snapshot when none exists yet", async () => {
    getOfferStatsCached.mockResolvedValueOnce({ snapshot: null, history: [] });
    getOfferStatsCached.mockResolvedValue({ snapshot, history });

    render(await StatsPage({ searchParams: Promise.resolve({}) }));

    expect(refreshOfferStats).toHaveBeenCalledOnce();
    expect(screen.getByText("Offres ouvertes")).toBeVisible();
  });

  it("explains the empty state when no snapshot can be computed", async () => {
    getOfferStatsCached.mockResolvedValue({ snapshot: null, history: [] });
    refreshOfferStats.mockRejectedValueOnce(new Error("db down"));

    render(await StatsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByText(/statistiques en préparation/i)).toBeVisible();
  });
});
