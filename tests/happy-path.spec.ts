import { expect, test } from "@playwright/test";

// Full flow against the real services: Supabase, Voyage and Claude.
// Needs real keys in .env.local and the migrations applied. Skips otherwise.
const REQUIRED_ENV = [
  "ANTHROPIC_API_KEY",
  "VOYAGE_API_KEY",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];
const hasKeys = REQUIRED_ENV.every((name) => Boolean(process.env[name]));

test.describe("happy path (real services)", () => {
  test.skip(!hasKeys, "Set real keys in .env.local to run this test.");
  test.beforeEach(() => {
    test.skip(test.info().project.name !== "desktop", "Runs once, on desktop.");
  });
  test.setTimeout(180_000);

  let docId: string | null = null;

  test.afterEach(async ({ request }) => {
    if (docId) await request.delete(`/api/docs/${docId}`);
  });

  test("upload a TXT, wait for ready, ask, see a cited answer, open the source", async ({ page }) => {
    const code = String(Date.now()).slice(-6);
    const fileName = `e2e-heron-${code}.txt`;

    // 1. Upload
    await page.goto("/docs");
    await page.getByTestId("upload-input").setInputFiles({
      name: fileName,
      mimeType: "text/plain",
      buffer: Buffer.from(
        `Project Heron handbook.\n\nThe launch code for Project Heron is ${code}. ` +
          "Only the team lead may use it.\n\nThe team meets every Tuesday at 10am.",
      ),
    });

    // 2. Wait for it to be processed
    const row = page.locator('[data-testid^="doc-"]', { hasText: fileName });
    await expect(row).toBeVisible({ timeout: 30_000 });
    docId = (await row.getAttribute("data-testid"))!.replace("doc-", "");
    await expect(row.getByText("Ready")).toBeVisible({ timeout: 120_000 });

    // 3. Ask, limited to this doc so other docs can't interfere
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Chat" }).click();
    await page.getByLabel("Search in").selectOption({ label: fileName });
    await page.getByLabel("Ask a question").fill("What is the launch code for Project Heron?");
    await page.getByRole("button", { name: "Ask" }).click();

    // 4. Answer with a citation
    const answer = page.locator('[data-testid^="message-"]').last();
    await expect(answer).toContainText(code, { timeout: 60_000 });
    await expect(page.getByRole("button", { name: "Ask" })).toBeVisible({ timeout: 60_000 }); // streaming done
    const citation = answer.locator('[data-testid^="citation-"]').first();
    await expect(citation).toBeVisible();

    // 5. Open the source
    await citation.click();
    const panel = page.getByRole("dialog");
    await expect(panel).toContainText(fileName);
    await expect(panel).toContainText(`The launch code for Project Heron is ${code}`);
  });
});
