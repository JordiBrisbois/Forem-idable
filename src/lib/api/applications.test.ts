import { afterEach, describe, expect, it, vi } from "vitest";

import { createApplication } from "@/lib/api/applications";

describe("createApplication", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("drops search-only job fields that the strict create schema rejects", async () => {
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ application: {} }), { status: 200 }));

    await createApplication({
      job: {
        id: "offer-1",
        title: "Développeur frontend",
        company: "Acme",
        location: "Lille",
        contractType: "CDI",
        contractTypeRaw: "Durée indéterminée",
        publicationDate: "2026-03-10T10:00:00.000Z",
        url: "https://example.com/offer-1",
        source: "forem",
        duplicateKey: "acme-developpeur-frontend",
        duplicateCount: 3,
        distanceKm: 12,
      },
    });

    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit | undefined)?.body));

    expect(body.job).toMatchObject({
      id: "offer-1",
      contractType: "CDI",
      contractTypeRaw: "Durée indéterminée",
    });
    expect(body.job).not.toHaveProperty("duplicateKey");
    expect(body.job).not.toHaveProperty("duplicateCount");
    expect(body.job).not.toHaveProperty("distanceKm");
  });
});
