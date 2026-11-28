import { expect, test } from "@playwright/test";

test.skip(process.env.E2E_REAL_DB !== "1", "requires the real database");

test.describe("public statistics", () => {
  test("renders the aggregates without a session", async ({ page }) => {
    await page.goto("/stats");

    await expect(
      page.getByRole("heading", { name: /le marché du travail en chiffres/i })
    ).toBeVisible();
    await expect(page.getByText("Offres ouvertes").first()).toBeVisible();
    await expect(page.getByText("Rythme de publication")).toBeVisible();
    await expect(page.getByText("Méthode et limites")).toBeVisible();
    await expect(page.getByText(/pas l'ensemble du marché belge/i)).toBeVisible();
  });

  test("is reachable from the sidebar", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Statistiques" }).first().click();

    await expect(page).toHaveURL(/\/stats$/);
    await expect(
      page.getByRole("heading", { name: /le marché du travail en chiffres/i })
    ).toBeVisible();
  });
});

test("filters the aggregates by contract and keeps it in the URL", async ({ page }) => {
  await page.goto("/stats");

  await page.getByRole("button", { name: "INTERIM", exact: true }).click();

  await expect(page).toHaveURL(/contrat=INTERIM/);
  await expect(page.getByText("Offres correspondantes")).toBeVisible();

  await page.getByRole("button", { name: /réinitialiser/i }).click();
  await expect(page).not.toHaveURL(/contrat=/);
  await expect(page.getByText("Offres ouvertes").first()).toBeVisible();
});