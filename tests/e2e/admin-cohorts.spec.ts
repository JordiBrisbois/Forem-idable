import { expect, test, type Route } from "@playwright/test";

function fulfillJson(route: Route, json: unknown, status = 200) {
  return route.fulfill({ status, json });
}

test("an admin supervises cohorts from the admin console", async ({ page }) => {
  await page.route("**/api/auth/me", (route) =>
    fulfillJson(route, {
      user: {
        id: 1,
        email: "admin@example.com",
        firstName: "Ada",
        lastName: "Admin",
        role: "admin",
      },
    }),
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
        groups: [
          {
            id: 10,
            name: "Promo 2026",
            createdAt: "2026-03-24T09:00:00.000Z",
            createdBy: {
              id: 1,
              email: "admin@example.com",
              firstName: "Ada",
              lastName: "Admin",
            },
            managerCoachId: 2,
            programId: null,
            programName: null,
            archivedAt: null,
            members: [],
            coaches: [
              {
                id: 2,
                email: "coach@example.com",
                firstName: "Camille",
                lastName: "Coach",
                role: "coach",
                lastSeenAt: "2026-03-24T10:00:00.000Z",
              },
            ],
          },
        ],
        availableCoaches: [],
      },
    }),
  );

  // Other admin endpoints are not needed for this flow.
  await page.route("**/api/admin/**", (route) => fulfillJson(route, {}));

  // Deep link straight to the section: the navigation is URL-derived, so this
  // also exercises reload/deep-link support without racing hydration clicks.
  await page.goto("/admin?section=cohortes");

  // The admin console is a read-only supervision surface: creation and member
  // management live in the coaching workspace (ADR-0015).
  await expect(page.getByText("Promo 2026", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Gérer Promo 2026" })).toHaveAttribute(
    "href",
    "/coach/cohorts/10",
  );
  await expect(page.getByRole("button", { name: "Créer une cohorte" })).toHaveCount(0);
});
