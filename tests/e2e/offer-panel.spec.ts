import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const offerId = "2164057";

const job = {
  id: offerId,
  title: "Peintre carrossier (H/F/X)",
  company: "KONVERT",
  location: "Namur",
  contractType: "CDI",
  publicationDate: "2026-11-26T09:00:00.000Z",
  url: `https://www.leforem.be/recherche-offres/offre-detail/${offerId}`,
  description: "Peinture industrielle",
  source: "forem",
};

const details = {
  source: "forem-detail-api",
  description: "Description complète de l'offre.",
  highlights: [{ label: "Employeur", value: "KONVERT" }],
  sections: [{ title: "Comment postuler", content: "Envoyez votre CV." }],
  job,
};

async function mockSearch(
  page: Page,
  jobs: (typeof job)[] = [job],
  detailsById: Record<string, typeof details> = { [offerId]: details },
) {
  await page.route("**/api/offers/facets", (route) =>
    route.fulfill({ json: { regimes: [], sectors: [], languages: [] } }),
  );
  await page.route("**/api/offers/status*", (route) =>
    route.fulfill({
      json: {
        offers: 1,
        lastSyncAt: null,
        lastSyncStatus: "success",
        ageMinutes: 5,
        stale: false,
        newOffers: null,
      },
    }),
  );
  await page.route("**/api/offers/search", (route) =>
    route.fulfill({ json: { jobs, total: jobs.length } }),
  );
  for (const [id, payload] of Object.entries(detailsById)) {
    await page.route(`**/api/offers/${id}`, (route) => route.fulfill({ json: payload }));
  }
}

test.describe("offer panel", () => {
  test("opens above the list, puts the offer in the URL and survives a reload", async ({
    page,
  }) => {
    await mockSearch(page);
    await page.goto("/?kw=E2E&bm=OR&goal=job");

    await page.locator("tbody").getByText(job.title).first().click();

    await expect(page.getByRole("dialog", { name: job.title })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`offre=${offerId}`));
    await expect(page.getByText("Description complète de l'offre.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Comment postuler" })).toBeVisible();

    await page.reload();

    await expect(page.getByRole("dialog", { name: job.title })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`offre=${offerId}`));
  });

  test("closes with Escape and removes the offer from the URL", async ({ page }) => {
    await mockSearch(page);
    await page.goto(`/?kw=E2E&bm=OR&goal=job&offre=${offerId}`);

    const panel = page.getByRole("dialog", { name: job.title });
    await expect(panel).toBeVisible();

    await page.keyboard.press("Escape");

    await expect(panel).toBeHidden();
    await expect(page).not.toHaveURL(/offre=/);
  });

  test("offers a link to open the offer on its own page", async ({ page }) => {
    await mockSearch(page);
    await page.goto(`/?kw=E2E&bm=OR&goal=job&offre=${offerId}`);

    const link = page.getByRole("link", { name: /ouvrir l'offre dans un onglet/i });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", new RegExp(`^/offres/${offerId}\\?from=`));
  });
});

test("keeps the same width whatever the description length", async ({ page }) => {
  const shortJob = { ...job, id: "2164057", title: "Offre courte" };
  const longJob = { ...job, id: "2164058", title: "Offre longue" };

  await mockSearch(page, [shortJob, longJob], {
    "2164057": { ...details, description: "Court.", job: shortJob },
    "2164058": {
      ...details,
      description: "Une description beaucoup plus longue. ".repeat(120),
      job: longJob,
    },
  });

  await page.goto("/?kw=E2E&bm=OR&goal=job&offre=2164057");
  const shortDialog = page.getByRole("dialog", { name: "Offre courte" });
  await expect(shortDialog).toBeVisible();
  const shortBox = await shortDialog.boundingBox();

  await page.goto("/?kw=E2E&bm=OR&goal=job&offre=2164058");
  const longDialog = page.getByRole("dialog", { name: "Offre longue" });
  await expect(longDialog).toBeVisible();
  const longBox = await longDialog.boundingBox();

  expect(shortBox?.width ?? 0).toBeGreaterThan(700);
  expect(Math.round(shortBox?.width ?? 0)).toBe(Math.round(longBox?.width ?? 0));
});

test.describe("offer panel on mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("closes from the visible close button", async ({ page }) => {
    await mockSearch(page);
    await page.goto(`/?kw=E2E&bm=OR&goal=job&offre=${offerId}`);

    const panel = page.getByRole("dialog", { name: job.title });
    await expect(panel).toBeVisible();

    // The panel fills the viewport on mobile: the close button is the only way
    // back to the list, so it must be visible and above the sticky header.
    const close = page.getByRole("button", { name: "Fermer le panneau" });
    await expect(close).toBeVisible();
    await close.click();

    await expect(panel).toBeHidden();
    await expect(page).not.toHaveURL(/offre=/);
  });
});
