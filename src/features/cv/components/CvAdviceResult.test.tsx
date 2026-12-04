import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CvAdviceResultView } from "./CvAdviceResult";
import type { CvAdviceResult } from "../types";

const advice: CvAdviceResult = {
  matchLevel: "partial",
  summary: "Profil proche du poste.",
  strengths: [{ label: "Java", evidence: "Projet Java dans le CV" }],
  gaps: [{ label: "Azure", advice: "Ajouter une expérience cloud" }],
  missingKeywords: ["Azure", "CI/CD"],
  bulletRewrites: [{ before: "API Java", after: "API Java/Spring" }],
  advice: ["Mettre les projets récents en avant"],
};

describe("CvAdviceResultView", () => {
  it("renders the actionable sections", () => {
    render(<CvAdviceResultView advice={advice} cached={false} />);

    expect(screen.getByText("Correspondance partielle")).toBeVisible();
    expect(screen.getByText("Java")).toBeVisible();
    expect(screen.getAllByText("Azure").length).toBeGreaterThan(0);
    expect(screen.getByText("API Java/Spring")).toBeVisible();
    expect(screen.getByText("Mettre les projets récents en avant")).toBeVisible();
  });
});
