import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SelectionPanel } from "./SelectionPanel";
import type { Job } from "@/types/job";

const job: Job = {
  id: "1",
  title: "Développeur web",
  company: "ACME",
  location: "Liège",
  contractType: "CDI",
  publicationDate: "2026-02-23",
  url: "https://example.com/1",
  source: "forem",
};

describe("SelectionPanel", () => {
  // Rendered above the results for anonymous visitors too, outside any
  // shell-level TooltipProvider: it owns its provider for ContractTypeBadge.
  it("renders a selection without a global TooltipProvider", () => {
    render(
      <SelectionPanel
        selectedJobs={[job]}
        onReset={vi.fn()}
        onRemove={vi.fn()}
        onSendToApplications={vi.fn()}
      />,
    );

    expect(screen.getByText("Développeur web")).toBeInTheDocument();
    expect(screen.getByText("CDI")).toBeInTheDocument();
  });
});
