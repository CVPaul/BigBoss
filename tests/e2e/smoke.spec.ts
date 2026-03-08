import { expect, test } from "@playwright/test";

test("homepage boots and health endpoint responds", async ({ page, request }) => {
  const health = await request.get("/api/health");

  expect(health.ok()).toBeTruthy();
  await expect(health.json()).resolves.toEqual({
    status: "ok",
    app: "BigBoss",
    env: "development",
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { name: /AI hires humans/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Launch founder setup/i })).toBeVisible();
});
