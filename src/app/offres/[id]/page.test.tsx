import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getOfferJob, getOfferDetail } = vi.hoisted(() => ({
  getOfferJob: vi.fn(),
  getOfferDetail: vi.fn(),
}));

vi.mock("@/lib/server/offers/repository", () => ({
  getOfferJob,
  getSimilarOffers: vi.fn(async () => []),
}));
vi.mock("@/lib/server/offers/detailService", () => ({ getOfferDetail }));
vi.mock("@/features/cv/components/OfferCvAdvice", () => ({
  OfferCvAdvice: () => null,
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-nonce": "test-nonce" }),
}));

import OfferPage, { generateMetadata } from "./page";

const job = {
  id: "2164057",
  title: "Peintre carrossier (H/F/X)",
  company: "KONVERT",
  location: "Namur",
  contractType: "CDI",
  publicationDate: "2026-11-26T09:00:00.000Z",
  url: "https://www.leforem.be/recherche-offres/offre-detail/2164057",
  description: "Peinture industrielle",
  source: "forem" as const,
};

const details = {
  source: "forem-detail-api" as const,
  description: "Description complète de l'offre.",
  highlights: [{ label: "Employeur", value: "KONVERT" }],
  sections: [{ title: "Comment postuler", content: "Envoyez votre CV." }],
};

function pageProps(id = "2164057", search: Record<string, string> = {}) {
  return { params: Promise.resolve({ id }), searchParams: Promise.resolve(search) };
}

describe("offer page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOfferJob.mockResolvedValue(job);
    getOfferDetail.mockResolvedValue(details);
  });

  it("renders the offer, its detail and the apply link", async () => {
    const page = await OfferPage(pageProps());
    render(page);

    expect(screen.getByRole("heading", { level: 1, name: job.title })).toBeVisible();
    expect(screen.getByText("Description complète de l'offre.")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Comment postuler" })).toBeVisible();
    expect(screen.getByRole("link", { name: /postuler sur le forem/i })).toHaveAttribute(
      "href",
      expect.stringContaining("leforem.be"),
    );
    expect(screen.getByRole("link", { name: /voir d'autres offres/i })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("exposes JobPosting structured data", async () => {
    render(await OfferPage(pageProps()));

    const script = document.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    const jsonLd = JSON.parse(script?.textContent ?? "{}");

    expect(jsonLd).toMatchObject({
      "@type": "JobPosting",
      title: job.title,
      directApply: false,
    });
  });

  it("404s when the offer is unknown", async () => {
    getOfferJob.mockResolvedValue(null);
    getOfferDetail.mockResolvedValue(null);

    await expect(OfferPage(pageProps("999"))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|404/i);
  });

  it("builds metadata with a canonical URL and a truncated description", async () => {
    const metadata = await generateMetadata(pageProps());

    expect(metadata.title).toContain(job.title);
    expect(metadata.alternates?.canonical).toMatch(/\/offres\/2164057$/);
    expect(String(metadata.description).length).toBeLessThanOrEqual(156);
  });

  it("asks robots not to index an unknown offer", async () => {
    getOfferJob.mockResolvedValue(null);

    const metadata = await generateMetadata(pageProps("999"));

    expect(metadata.robots).toMatchObject({ index: false });
  });
});

describe("offer page back link", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOfferJob.mockResolvedValue(job);
    getOfferDetail.mockResolvedValue(details);
  });

  it("returns to the search the visitor came from", async () => {
    const from = "/?kw=cuisine&bm=OR&goal=job&page=2";
    render(await OfferPage(pageProps("2164057", { from })));

    expect(screen.getByRole("link", { name: /revenir à la recherche/i })).toHaveAttribute(
      "href",
      from,
    );
  });

  it("ignores an external from value", async () => {
    render(await OfferPage(pageProps("2164057", { from: "//evil.example/phish" })));

    expect(screen.getByRole("link", { name: /voir d'autres offres/i })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.queryByRole("link", { name: /revenir à la recherche/i })).toBeNull();
  });
});
