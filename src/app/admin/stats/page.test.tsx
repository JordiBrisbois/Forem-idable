import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUser, getAdminQualityStats, getLatestSnapshot, redirect } = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getAdminQualityStats: vi.fn(),
  getLatestSnapshot: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("@/lib/server/auth", () => ({ getCurrentUserReadOnly: getCurrentUser }));
vi.mock("@/lib/authz", () => ({ isAdmin: (role?: string) => role === "admin" }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/server/stats/repository", () => ({ getAdminQualityStats, getLatestSnapshot }));
vi.mock("@/features/stats/components/StatsRefreshButton", () => ({
  StatsRefreshButton: () => <button type="button">Recalculer</button>,
}));

import AdminStatsPage from "./page";

const quality = {
  totalOffers: 24163,
  detailsCached: 19000,
  missingCoordinates: 120,
  missingCompany: 40,
  missingPublicationDate: 3,
  missingLocation: 7,
  staleOffers: 0,
  expiringSoon: 210,
  lastSyncAt: "2026-11-30T07:00:00.000Z",
  lastSyncStatus: "success",
  ageMinutes: 60,
};

describe("admin stats page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUser.mockResolvedValue({ id: 1, role: "admin" });
    getAdminQualityStats.mockResolvedValue(quality);
    getLatestSnapshot.mockResolvedValue({
      day: "2026-11-30",
      totalOffers: 24163,
      computedAt: "2026-11-30T08:00:00.000Z",
    });
  });

  it("sends a non-admin back to the admin page", async () => {
    getCurrentUser.mockResolvedValueOnce({ id: 2, role: "user" });

    await expect(AdminStatsPage()).rejects.toThrow(/NEXT_REDIRECT/);
    expect(redirect).toHaveBeenCalledWith("/admin");
  });

  it("shows the data-quality counters to an admin", async () => {
    render(await AdminStatsPage());

    expect(screen.getByText(/qualité des données/i)).toBeVisible();
    expect(screen.getByText(/offres sans coordonnées/i)).toBeVisible();
    expect(screen.getByText(/couverture et instantané/i)).toBeVisible();
    expect(screen.getByRole("button", { name: /recalculer/i })).toBeVisible();
    expect(screen.getByRole("link", { name: /page publique/i })).toHaveAttribute(
      "href",
      "/stats"
    );
  });
});
