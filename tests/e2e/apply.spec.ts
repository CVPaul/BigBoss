import { expect, test } from "@playwright/test";

const happyEvidencePath = ".sisyphus/evidence/task-5-sourcing-happy.png";
const errorEvidencePath = ".sisyphus/evidence/task-5-sourcing-error.png";

test("public applicant flow screens inbound candidates and founder can manage pre-vetted workers", async ({ page }) => {
  test.setTimeout(60_000);

  await page.request.post("/api/test/reset");

  const uniqueId = Date.now();
  const workerName = `Morgan Editor ${uniqueId}`;
  const workerEmail = `morgan.${uniqueId}@example.com`;
  const applicantEmail = `taylor.${uniqueId}@example.com`;

  await page.goto("/dashboard/workers");
  await expect(page.getByRole("button", { name: "Save worker" })).toBeEnabled();

  await page.getByPlaceholder("Display name").fill(workerName);
  await page.getByPlaceholder("Email").fill(workerEmail);
  await page.getByPlaceholder("content writer, seo").fill("editing, research");
  await page.getByPlaceholder("https://example.com/sample").fill("https://example.com/morgan-portfolio");
  await page.getByPlaceholder("Rate in USD/hour").fill("45");
  await page.getByPlaceholder("Availability hours/week").fill("15");
  await page.locator('form select[name="status"]').first().selectOption("rejected");
  await page.getByRole("button", { name: "Save worker" }).click();

  await expect
    .poll(async () => {
      const response = await page.request.get("/api/workers");
      const snapshot = (await response.json()) as {
        workers: Array<{ displayName: string; email: string; status: string }>;
      };

      return snapshot.workers.find((worker) => worker.email === workerEmail)?.status ?? "missing";
    })
    .toBe("rejected");

  await page.reload();
  await expect(page.getByText(workerName)).toBeVisible();

  const workerCard = page.locator("form").filter({ has: page.getByText(workerName) }).first();
  await expect(workerCard.getByRole("button", { name: "Update worker" })).toBeEnabled();
  await workerCard.locator('select[name="status"]').selectOption("approved_pool");
  await workerCard.getByRole("button", { name: "Update worker" }).click();

  await expect
    .poll(async () => {
      const response = await page.request.get("/api/workers");
      const snapshot = (await response.json()) as {
        workers: Array<{ email: string; status: string; canReceiveTasks: boolean }>;
      };

      const worker = snapshot.workers.find((entry) => entry.email === workerEmail);
      return worker ? `${worker.status}:${worker.canReceiveTasks}` : "missing";
    })
    .toBe("approved_pool:true");

  await expect(workerCard.getByText(/Not connected and not payout-ready/i)).toBeVisible();
  await expect(workerCard.getByText(/Payout not ready/i)).toBeVisible();
  await workerCard.getByPlaceholder("acct_1234 \(optional\)").fill("acct_morgan_ready");
  await workerCard.getByRole("button", { name: "Update worker" }).click();
  await expect(page.getByRole("status")).toContainText("Worker updated.");

  await expect
    .poll(async () => {
      const response = await page.request.get("/api/workers");
      const snapshot = (await response.json()) as {
        workers: Array<{ email: string; payoutConnected: boolean; payoutReady: boolean; stripeAccountId: string | null }>;
      };

      const worker = snapshot.workers.find((entry) => entry.email === workerEmail);
      return worker
        ? `${worker.payoutConnected}:${worker.payoutReady}:${worker.stripeAccountId}`
        : "missing";
    })
    .toBe("true:true:acct_morgan_ready");

  await page.reload();
  const updatedWorkerCard = page.locator("form").filter({ has: page.getByText(workerName) }).first();
  await expect(updatedWorkerCard.getByText(/Connected and payout-ready/i)).toBeVisible();
  await expect(updatedWorkerCard.getByText(/Payout ready/i)).toBeVisible();
  await expect(updatedWorkerCard.getByText(/Stripe account acct_morgan_ready/i)).toBeVisible();

  await page.goto("/apply");
  await expect(page.getByRole("button", { name: "Apply to BigBoss" })).toBeEnabled();
  await page.getByLabel("Full name").fill("Taylor Writer");
  await page.getByLabel("Email").fill(applicantEmail);
  await page.getByLabel("Profile summary").fill("I write SEO blog posts for startups and deliver clear drafts fast.");
  await page.getByLabel("Skill tags").fill("content writer, seo");
  await page.getByLabel("Rate (USD/hour)").fill("45");
  await page.getByLabel("Availability (hours/week)").fill("18");
  await page.getByLabel("Sample URLs").fill("https://example.com/taylor-article");
  await page.getByRole("button", { name: "Apply to BigBoss" }).click();

  await expect
    .poll(async () => {
      const response = await page.request.get("/api/workers");
      const snapshot = (await response.json()) as {
        applications: Array<{ applicantEmail: string; status: string; canReceiveTasks: boolean }>;
      };

      const application = snapshot.applications.find((entry) => entry.applicantEmail === applicantEmail);
      return application ? `${application.status}:${application.canReceiveTasks}` : "missing";
    })
    .toBe("approved_pool:true");

  await page.screenshot({ path: happyEvidencePath, fullPage: true });
});

test("public applicant flow blocks missing sample urls", async ({ page }) => {
  await page.request.post("/api/test/reset");

  const uniqueId = Date.now();

  await page.goto("/apply");
  await expect(page.getByRole("button", { name: "Apply to BigBoss" })).toBeEnabled();
  await page.getByLabel("Full name").fill("Jordan Candidate");
  await page.getByLabel("Email").fill(`jordan.${uniqueId}@example.com`);
  await page.getByLabel("Profile summary").fill("I deliver content for startup blogs and can work weekly.");
  await page.getByLabel("Skill tags").fill("content writer, seo");
  await page.getByLabel("Rate (USD/hour)").fill("40");
  await page.getByLabel("Availability (hours/week)").fill("12");
  await page.getByLabel("Sample URLs").fill("not-a-url");
  await page.getByRole("button", { name: "Apply to BigBoss" }).click();

  await expect(page.getByRole("status")).toContainText("Every sample link must be a valid URL.");
  await page.screenshot({ path: errorEvidencePath, fullPage: true });
});
