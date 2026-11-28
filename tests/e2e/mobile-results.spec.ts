import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const PAGE_SIZE = 15;
const TOTAL = 30;

function buildJob(index: number) {
  return {
    id: String(2100000 + index),
    title: `Offre mobile ${index}`,
    company: "Entreprise test",
    location: "Namur",
    contractType: "CDI",
    publicationDate: "2026-11-27T09:00:00.000Z",
    url: `https://www.leforem.be/recherche-offres/offre-detail/${2100000 + index}`,
    description: "Description",
    source: "forem",
  };
}

async function mockSearch(page: Page) {
  await page.route("**/api/offers/facets", (route) =>
    route.fulfill({ json: { regimes: [], sectors: [], languages: [] } })
  );
  await page.route("**/api/offers/status*", (route) =>
    route.fulfill({
      json: {
        offers: TOTAL,
        lastSyncAt: null,
        lastSyncStatus: "success",
        ageMinutes: 5,
        stale: false,
        newOffers: null,
      },
    })
  );
  await page.route("**/api/offers/2100*", (route) =>
    route.fulfill({ json: { source: "mirror", highlights: [], sections: [], job: null } })
  );
  await page.route("**/api/offers/search", async (route) => {
    const body = (route.request().postDataJSON() ?? {}) as { offset?: number; limit?: number };
    const offset = body.offset ?? 0;
    const limit = body.limit ?? PAGE_SIZE;
    const jobs = Array.from({ length: limit }, (_, index) => buildJob(offset + index + 1));

    await route.fulfill({ json: { jobs, total: TOTAL } });
  });
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe("mobile results", () => {
  test("keeps each offer card compact and opens the offer from the card", async ({ page }) => {
    await mockSearch(page);
    await page.goto("/?kw=mobile&bm=OR&goal=job");

    const firstCard = page.locator("article").filter({ hasText: "Offre mobile 1" }).first();
    await expect(firstCard).toBeVisible();

    // One primary action and icon-only secondary ones: no stacked "Détails" row.
    await expect(firstCard.getByRole("button", { name: /ajouter au suivi/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Détails" })).toHaveCount(0);

    // A 390px-wide card must stay compact rather than fill half the screen.
    const box = await firstCard.boundingBox();
    expect(box?.height ?? 0).toBeLessThan(230);

    await firstCard.click();
    await expect(page).toHaveURL(/offre=/);
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("brings the list back to the top when changing page", async ({ page }) => {
    await mockSearch(page);
    await page.goto("/?kw=mobile&bm=OR&goal=job");
    await expect(page.getByText(/1-15 sur 30 offres/)).toBeVisible();

    await page.getByRole("button", { name: /aller à la page suivante/i }).scrollIntoViewIfNeeded();
    const scrolledBefore = await page.evaluate(() => window.scrollY);
    expect(scrolledBefore).toBeGreaterThan(200);

    await page.getByRole("button", { name: /aller à la page suivante/i }).click();
    await expect(page.getByText(/16-30 sur 30 offres/)).toBeVisible();

    await expect
      .poll(async () => page.evaluate(() => window.scrollY))
      .toBeLessThan(scrolledBefore);

    const heading = page.getByRole("heading", { name: "Résultats de recherche" });
    await expect(heading).toBeInViewport();
  });

});
