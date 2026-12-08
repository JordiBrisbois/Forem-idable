import { expect, test, type Route } from "@playwright/test";
import { e2eSessionCookie } from "./support/session";

function fulfillJson(route: Route, json: unknown, status = 200) {
  return route.fulfill({ status, json });
}

test("an admin can create a cohort from the admin console", async ({ page, context, baseURL }) => {
  let createdName: string | null = null;

  // The middleware only checks the presence of the session cookie.
  await context.addCookies([e2eSessionCookie(baseURL)]);

  await page.route("**/api/auth/me", (route) =>
    fulfillJson(route, {
      user: {
        id: 1,
        email: "admin@example.com",
        firstName: "Ada",
        lastName: "Admin",
        role: "admin",
      },
    })
  );

  await page.route("**/api/coach/dashboard", (route) =>
    fulfillJson(route, {
      dashboard: {
        viewer: {
          id: 1,
          email: "admin@example.com",
          firstName: "Ada",
          lastName: "Admin",
          role: "admin",
        },
        users: [],
        groups: [],
        availableCoaches: [],
      },
    })
  );

  const aiLimits = {
    plans: [
      { plan: "standard", dailyLimit: 3, monthlyLimit: 15 },
      { plan: "premium", dailyLimit: 10, monthlyLimit: 60 },
    ],
    groups: [],
    usage: { daily: 0, monthly: 0, costUsd: 0 },
    topUsers: [],
    hardCaps: {
      dailyPerUser: 50,
      monthlyPerUser: 500,
      globalDailyRequests: 1000,
      globalMonthlyBudgetUsd: 100,
      maxCvProfiles: 5,
    },
  };

  // Other admin endpoints are not needed for this flow.
  await page.route("**/api/admin/**", (route) => fulfillJson(route, {}));
  await page.route("**/api/admin/ai", (route) => fulfillJson(route, aiLimits));

  await page.route("**/api/coach/groups", async (route) => {
    if (route.request().method() === "POST") {
      createdName = (route.request().postDataJSON() as { name: string }).name;
      await fulfillJson(route, { group: { id: 1 } }, 201);
      return;
    }
    await fulfillJson(route, {});
  });

  await page.goto("/admin");
  await page.getByRole("tab", { name: "Cohortes" }).click();

  await page.getByRole("button", { name: "Créer une cohorte" }).click();
  await page.getByLabel("Nom de la cohorte").fill("Promo 2026");
  await page.getByRole("button", { name: "Créer", exact: true }).click();

  await expect.poll(() => createdName).toBe("Promo 2026");
});
