import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // No database in this test: pretend there are no docs yet.
  await page.route("**/api/docs", (route) => route.fulfill({ json: { docs: [] } }));
});

test("both pages load and nav works", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Upload a doc to get started" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Docs", exact: true }).click();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole("heading", { name: "Your docs" })).toBeVisible();
  await expect(page.getByText("No docs yet.")).toBeVisible();
});
