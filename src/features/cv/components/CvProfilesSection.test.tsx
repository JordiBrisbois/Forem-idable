import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CvProfilesSection } from "./CvProfilesSection";
import type { CvProfileMeta } from "../types";

const profiles: CvProfileMeta[] = [
  {
    id: 1,
    label: "DevOps junior",
    fileName: "devops.pdf",
    contentHash: "a",
    pages: 1,
    isDefault: true,
    updatedAt: "2026-12-05T10:00:00.000Z",
  },
  {
    id: 2,
    label: "Support",
    fileName: "support.pdf",
    contentHash: "b",
    pages: 2,
    isDefault: false,
    updatedAt: "2026-12-04T10:00:00.000Z",
  },
];

const actions = {
  isLoading: false,
  isUploading: false,
  onUpload: vi.fn(async () => true),
  onRename: vi.fn(async () => true),
  onMakeDefault: vi.fn(async () => true),
  onDelete: vi.fn(async () => true),
};

describe("CvProfilesSection", () => {
  it("lists CVs, the default badge and the 5-CV counter", () => {
    render(<CvProfilesSection profiles={profiles} {...actions} />);

    expect(screen.getByText("Mes CV")).toBeVisible();
    expect(screen.getByText(/2\/5 CV/)).toBeVisible();
    expect(screen.getByText("DevOps junior")).toBeVisible();
    expect(screen.getByText("Par défaut")).toBeVisible();
    expect(screen.getByText("Support")).toBeVisible();
  });

  it("disables upload at the limit", () => {
    const five = Array.from({ length: 5 }, (_, index) => ({
      ...profiles[0],
      id: index + 1,
      label: `CV ${index + 1}`,
      isDefault: index === 0,
    }));

    render(<CvProfilesSection profiles={five} {...actions} />);

    expect(screen.getByRole("button", { name: "Déposer un CV" })).toBeDisabled();
  });

  it("opens the upload dialog", () => {
    render(<CvProfilesSection profiles={[]} {...actions} />);

    fireEvent.click(screen.getByRole("button", { name: "Déposer mon premier CV" }));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByLabelText("Nom du CV")).toBeInTheDocument();
  });
});
