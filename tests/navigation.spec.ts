import { expect, test } from "@playwright/test";

test("both pages load and nav works", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Upload a doc to get started" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Docs", exact: true }).click();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole("heading", { name: "Your docs" })).toBeVisible();
});
