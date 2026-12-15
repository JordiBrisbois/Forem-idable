import { afterEach, describe, expect, it, vi } from "vitest";
import { photonProvider } from "./geocoding";

describe("Photon geocoding provider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps Belgian results and exposes coordinates", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          features: [
            {
              geometry: { coordinates: [4.86, 50.46] },
              properties: { name: "Namur", city: "Namur", countrycode: "BE", country: "Belgique" },
            },
            {
              geometry: { coordinates: [2.35, 48.85] },
              properties: { name: "Paris", countrycode: "FR" },
            },
          ],
        }),
      }),
    );

    const results = await photonProvider.search("Namur", 5);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      name: "Namur",
      lat: "50.46",
      lon: "4.86",
      provider: "photon",
    });
  });
});
