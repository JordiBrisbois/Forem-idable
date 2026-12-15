import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/server/cache/budget", () => ({
  reserveOdwbCall: async () => ({ allowed: true, used: 1, limit: 10000, remaining: 9999 }),
}));

import { fetchAllOdwbOffers } from "./odwb";
import { OffersSourceError } from "./types";

describe("fetchAllOdwbOffers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carries the upstream reset instant on a 429", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ reset_time: "2026-12-10T00:00:00Z" }), { status: 429 }),
      ),
    );

    const error = await fetchAllOdwbOffers().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(OffersSourceError);
    expect((error as OffersSourceError).kind).toBe("rate-limited");
    expect((error as OffersSourceError).retryAt?.toISOString()).toBe("2026-12-10T00:00:00.000Z");
  });

  it("still reports a rate limit when the body is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 429 })),
    );

    const error = await fetchAllOdwbOffers().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(OffersSourceError);
    expect((error as OffersSourceError).kind).toBe("rate-limited");
    expect((error as OffersSourceError).retryAt).toBeUndefined();
  });
});
