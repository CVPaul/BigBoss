import { expect, test } from "@playwright/test";

const happyEvidencePath = ".sisyphus/evidence/task-9-dashboard-happy.png";

const founderSetupPayload = {
  companyName: "Acme Indie",
  startupGoal: "Publish 3 SEO articles this week",
  dailyBudgetCapCents: 20_000,
  maxPayoutPerTaskCents: 6_000,
  allowedArtifactTypes: ["markdown", "url"],
  assignmentsPaused: false,
};

const passingMarkdownArtifact = `
# Overview
This overview defines the primary audience segment and business leverage for the founder goal.

# Checklist Coverage
We list three high intent content angles ranked by leverage and audience fit.

# Primary audience
The audience is founders who need seo leverage and stronger audience growth.

# High intent
Angle one is seo workflow leverage. Angle two is content planning leverage. Angle three is audience conversion leverage.

# Recommendation
We recommend the best audience angle and explain why BigBoss should prioritize it this week.
`.repeat(3);

async function seedVerifiedTask(request: import("@playwright/test").APIRequestContext) {
  const onboardingResponse = await request.post("/api/onboarding", { data: founderSetupPayload });
  expect(onboardingResponse.ok()).toBeTruthy();
  const onboardingState = (await onboardingResponse.json()) as { tasks: Array<{ id: string }> };
  const workerEmail = `morgan.${Date.now()}@example.com`;

  const createWorkerResponse = await request.post("/api/workers", {
    data: {
      displayName: "Morgan Writer",
      email: workerEmail,
      skillTagsText: "content writer, seo",
      sampleUrlsText: "https://example.com/morgan-writer",
      rateUsd: 45,
      availabilityHoursPerWeek: 16,
      status: "approved_pool",
    },
  });

  expect(createWorkerResponse.ok()).toBeTruthy();

  const workerSnapshot = (await (await request.get("/api/workers")).json()) as {
    workers: Array<{ id: string; email: string }>;
  };
  const workerId = workerSnapshot.workers.find((worker) => worker.email === workerEmail)?.id;
  expect(workerId).toBeTruthy();

  const assignmentResponse = await request.post("/api/assignments", {
    data: {
      taskId: onboardingState.tasks[0]!.id,
      workerId,
    },
  });

  expect(assignmentResponse.ok()).toBeTruthy();
  const assignmentPayload = (await assignmentResponse.json()) as { assignment: { id: string } };

  const acceptResponse = await request.post(`/api/assignments/${assignmentPayload.assignment.id}/respond`, {
    data: {
      workerId,
      decision: "accept",
    },
  });

  expect(acceptResponse.ok()).toBeTruthy();

  const submissionResponse = await request.post("/api/submissions", {
    data: {
      assignmentId: assignmentPayload.assignment.id,
      workerId,
      artifactType: "markdown",
      markdown: passingMarkdownArtifact,
    },
  });

  expect(submissionResponse.ok()).toBeTruthy();

  return {
    taskId: onboardingState.tasks[0]!.id,
  };
}

test.describe("founder dashboard", () => {
  test.beforeEach(async ({ request }) => {
    await request.post("/api/test/reset");
  });

  test("freezes payouts and pauses assignments from the founder dashboard", async ({ page, request }) => {
    await seedVerifiedTask(request);

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: "Acme Indie" })).toBeVisible();
    await expect(page.getByText(/Pending payouts/i)).toBeVisible();
    await expect(page.getByText("1").first()).toBeVisible();

    await page.getByRole("button", { name: /Freeze payouts/i }).click();
    await expect(page.getByRole("status")).toContainText("Payouts frozen. Release attempts now block immediately.");
    await expect(page.getByText(/Payouts frozen/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Pause assignments/i }).click();
    await expect(page.getByRole("status")).toContainText("Assignments paused. New proposals stop immediately.");
    await expect(page.getByText(/Assignments paused/i).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(/Payout freeze active/i)).toBeVisible();
    await expect(page.getByText(/Assignments paused/i).first()).toBeVisible();
    await expect(page.locator(".bb-metric-card").filter({ hasText: "Pending payouts" })).toContainText("1");

    await page.selectOption('select[name="entity"]', "verification");
    await page.selectOption('select[name="event"]', "verification_completed");
    await page.getByRole("button", { name: /Apply filters/i }).click();
    await expect(page.locator(".bb-ledger-row").filter({ hasText: "Verification Completed" })).toHaveCount(2);

    await page.screenshot({ path: happyEvidencePath, fullPage: true });
  });
});
