import { expect, test } from "@playwright/test";

test.describe("founder onboarding", () => {
  test.beforeEach(async ({ request }) => {
    await request.post("/api/test/reset");
  });

  test("creates the starter backlog and persists pause settings", async ({ page }) => {
    await page.goto("/onboarding");

    await page.getByLabel("Company name").fill("Acme Indie");
    await page.getByLabel("Startup goal").fill("Publish 3 SEO articles this week");
    await page.getByLabel("Daily budget cap ($)").fill("200");
    await page.getByLabel("Max payout per task ($)").fill("60");
    await page.getByRole("button", { name: /Markdown brief/i }).click();
    await page.getByRole("button", { name: /Published URL/i }).click();
    await page.getByText(/Launch live/i).click();
    await page.getByRole("button", { name: /Build my first backlog/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Acme Indie" })).toBeVisible();
    await expect(page.getByText(/Why now:/i).first()).toBeVisible();
    const backlogRegion = page.getByRole("region", { name: "Backlog detail" });
    await expect(backlogRegion.locator("article.bb-task-card")).toHaveCount(4);
    await page.screenshot({
      path: ".sisyphus/evidence/task-3-onboarding-happy.png",
      fullPage: true,
    });

    await page.getByRole("link", { name: /Settings/i }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole("button", { name: /Pause BigBoss/i }).click();
    await expect(page.getByRole("status")).toContainText("Paused");
    await page.reload();
    await expect(page.getByRole("status")).toContainText("Paused");
    await page.getByRole("button", { name: /Resume BigBoss/i }).click();
    await expect(page.getByRole("status")).toContainText("Live");
    await page.reload();
    await expect(page.getByRole("status")).toContainText("Live");
  });

  test("blocks submit when the daily budget cap is missing", async ({ page }) => {
    await page.goto("/onboarding");

    await page.getByLabel("Company name").fill("Acme Indie");
    await page.getByLabel("Startup goal").fill("Publish 3 SEO articles this week");
    await page.getByLabel("Max payout per task ($)").fill("60");
    await page.getByRole("button", { name: /Markdown brief/i }).click();
    await page.getByText(/Start paused/i).click();
    await page.getByRole("button", { name: /Build my first backlog/i }).click();

    await expect(page.getByTestId("dailyBudgetCapCents-error")).toHaveText(
      "Daily budget cap is required.",
    );
    await page.screenshot({
      path: ".sisyphus/evidence/task-3-onboarding-error.png",
      fullPage: true,
    });
  });
});
