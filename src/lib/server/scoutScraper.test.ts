import { afterEach, describe, expect, it, vi } from "vitest";
import { scrapeEmails } from "./scoutScraper";

const PUBLIC_IP = "93.184.216.34";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("scrapeEmails SSRF protection", () => {
  it("never fetches a private address", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(scrapeEmails("http://127.0.0.1/")).resolves.toEqual([]);
    await expect(scrapeEmails("http://169.254.169.254/latest/meta-data")).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("extracts an email from a public page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response('<a href="mailto:contact@entreprise.be">Contact</a>', {
            status: 200,
            headers: { "content-type": "text/html" },
          }),
      ),
    );

    await expect(scrapeEmails(`https://${PUBLIC_IP}/`)).resolves.toContain("contact@entreprise.be");
  });

  it("does not follow redirects", async () => {
    const fetchMock = vi.fn(
      async () => new Response(null, { status: 301, headers: { location: "http://127.0.0.1/" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(scrapeEmails(`https://${PUBLIC_IP}/`)).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
