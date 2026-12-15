import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OfferPanel } from "./OfferPanel";
import type { Job } from "@/types/job";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/features/jobs/hooks/useSimilarOffers", () => ({
  useSimilarOffers: () => ({ jobs: [], isLoading: false }),
}));

vi.mock("@/features/cv/components/OfferCvAdvice", () => ({
  OfferCvAdvice: () => null,
}));

const job: Job = {
  id: "2178286",
  title: "Développeur web",
  company: "ACME",
  location: "Liège",
  contractType: "CDI",
  publicationDate: "2026-02-23",
  url: "https://example.com/1",
  source: "forem",
};

describe("OfferPanel", () => {
  // Anonymous visitors have no shell-level TooltipProvider (it lives in the
  // signed-in SidebarProvider). The panel renders ContractTypeBadge, a Radix
  // Tooltip, so it must carry its own provider or the first open throws.
  it("opens without a global TooltipProvider", () => {
    render(
      <OfferPanel
        job={job}
        open
        onOpenChange={vi.fn()}
        details={null}
        status="idle"
        error={null}
        applied={false}
        isAuthenticated={false}
        isApplicationsLoaded
        onTrackApplication={vi.fn()}
      />,
    );

    expect(screen.getByText("Développeur web")).toBeInTheDocument();
    expect(screen.getByText("CDI")).toBeInTheDocument();
  });
});
