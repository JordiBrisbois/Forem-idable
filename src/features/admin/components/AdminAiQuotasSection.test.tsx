import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminAiQuotasSection } from "./AdminAiQuotasSection";

const payload = {
  plans: [{ plan: "standard", dailyLimit: 3, monthlyLimit: 15 }],
  groups: [
    {
      id: 1,
      name: "Promo 2026",
      dailyLimit: 10,
      monthlyLimit: 40,
      monthlyPool: 200,
    },
  ],
  usage: { daily: 2, monthly: 12, costUsd: 0.42 },
  topUsers: [{ email: "student@example.com", count: 4, costUsd: 0.1 }],
  hardCaps: {
    dailyPerUser: 50,
    monthlyPerUser: 500,
    globalDailyRequests: 1000,
    globalMonthlyBudgetUsd: 100,
    maxCvProfiles: 5,
  },
};

describe("AdminAiQuotasSection", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders plans, groups and hard caps", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 }),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AdminAiQuotasSection />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByText("Limites du conseil CV")).toBeVisible());
    expect(screen.getByText(/50\/jour/)).toBeVisible();
    expect(screen.getByText("Promo 2026")).toBeVisible();
    expect(screen.getByDisplayValue("10")).toBeInTheDocument();
    expect(screen.getByText("2 analyses aujourd'hui")).toBeVisible();
    expect(screen.getByText("student@example.com")).toBeVisible();
  });
});
