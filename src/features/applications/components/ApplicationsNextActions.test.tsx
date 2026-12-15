import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { JobApplication } from "@/types/application";
import { ApplicationsNextActions } from "./ApplicationsNextActions";

function application(overrides: Partial<JobApplication> & { id: string }): JobApplication {
  return {
    job: {
      id: overrides.id,
      title: `Poste ${overrides.id}`,
      company: "Entreprise",
      location: "Namur",
      contractType: "CDI",
      publicationDate: "2026-11-01T00:00:00.000Z",
      url: `https://example.test/${overrides.id}`,
      source: "forem",
    },
    appliedAt: "2026-11-01T00:00:00.000Z",
    followUpDueAt: "2026-11-30T00:00:00.000Z",
    followUpEnabled: true,
    status: "in_progress",
    updatedAt: "2026-11-20T00:00:00.000Z",
    ...overrides,
  };
}

describe("ApplicationsNextActions", () => {
  const now = new Date("2026-12-01T10:00:00.000Z");

  it("lists due follow-ups and upcoming interviews", () => {
    const onOpenDetails = vi.fn();
    render(
      <ApplicationsNextActions
        now={now}
        onOpenDetails={onOpenDetails}
        applications={[
          application({ id: "due", followUpDueAt: "2026-11-28T00:00:00.000Z" }),
          application({
            id: "interview",
            status: "interview",
            interviewAt: "2026-12-03T09:00:00.000Z",
            followUpDueAt: "2026-12-20T00:00:00.000Z",
          }),
        ]}
      />,
    );

    expect(screen.getByText("Relances dues")).toBeInTheDocument();
    expect(screen.getByText("Entretiens cette semaine")).toBeInTheDocument();
    expect(screen.getByText(/Poste due/)).toBeInTheDocument();
    expect(screen.getByText(/Poste interview/)).toBeInTheDocument();
  });

  it("lists applications without movement for two weeks", () => {
    render(
      <ApplicationsNextActions
        now={now}
        onOpenDetails={vi.fn()}
        applications={[
          application({
            id: "stale",
            followUpEnabled: false,
            followUpDueAt: "2026-12-20T00:00:00.000Z",
            updatedAt: "2026-11-01T00:00:00.000Z",
          }),
        ]}
      />,
    );

    expect(screen.getByText("Sans mouvement")).toBeInTheDocument();
    expect(screen.getByText(/Poste stale/)).toBeInTheDocument();
  });

  it("renders nothing when there is no action", () => {
    const { container } = render(
      <ApplicationsNextActions
        now={now}
        onOpenDetails={vi.fn()}
        applications={[
          application({
            id: "fresh",
            followUpEnabled: false,
            followUpDueAt: "2026-12-20T00:00:00.000Z",
            updatedAt: "2026-11-30T00:00:00.000Z",
          }),
        ]}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
