import { expect, test } from "@playwright/test";

// UI flow with the API mocked: streamed answer, citation chip, sources panel.
// The full flow against real services is the Phase 4 happy-path test.
test("asks a question and opens a cited source", async ({ page }) => {
  await page.route("**/api/docs", (route) =>
    route.fulfill({
      json: {
        docs: [
          {
            id: "d1",
            name: "Guide.pdf",
            fileType: "pdf",
            pageCount: 3,
            status: "ready",
            error: null,
            createdAt: "2026-12-19T10:00:00Z",
          },
        ],
      },
    }),
  );
  await page.route("**/api/ask", (route) =>
    route.fulfill({
      contentType: "text/plain; charset=utf-8",
      body:
        JSON.stringify({
          sources: [{ id: 1, docId: "d1", docName: "Guide.pdf", page: 2, content: "Refunds take 30 days from delivery." }],
        }) + "\nRefunds take 30 days [1].",
    }),
  );

  await page.goto("/");
  await page.getByLabel("Ask a question").fill("How long do refunds take?");
  await page.getByRole("button", { name: "Ask" }).click();

  await expect(page.getByText("Refunds take 30 days", { exact: false }).last()).toBeVisible();
  await page.getByTestId("citation-1").click();

  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  await expect(panel.getByText("Refunds take 30 days from delivery.")).toBeVisible();
  await expect(panel.getByText("Page 2")).toBeVisible();

  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toBeHidden();
});
