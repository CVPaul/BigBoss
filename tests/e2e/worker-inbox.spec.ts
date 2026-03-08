import { expect, test } from "@playwright/test";

const happyEvidencePath = ".sisyphus/evidence/task-6-inbox-happy.png";
const errorEvidencePath = ".sisyphus/evidence/task-6-inbox-error.png";

const founderSetupPayload = {
  companyName: "Acme Indie",
  startupGoal: "Publish 3 SEO articles this week",
  dailyBudgetCapCents: 20_000,
  maxPayoutPerTaskCents: 6_000,
  allowedArtifactTypes: ["markdown", "url"],
  assignmentsPaused: false,
};

test.describe("worker inbox", () => {
  test.beforeEach(async ({ request }) => {
    await request.post("/api/test/reset");
  });

  test("approved worker accepts a mission brief", async ({ page, request }) => {
    const onboardingResponse = await request.post("/api/onboarding", { data: founderSetupPayload });
    expect(onboardingResponse.ok()).toBeTruthy();
    const onboardingState = (await onboardingResponse.json()) as { tasks: Array<{ id: string }> };
    const uniqueId = Date.now();
    const workerEmail = `morgan.${uniqueId}@example.com`;

    const createWorkerResponse = await request.post("/api/workers", {
      data: {
        displayName: "Morgan Brief",
        email: workerEmail,
        skillTagsText: "content writer, seo",
        sampleUrlsText: "https://example.com/morgan-brief",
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

    await page.goto(`/worker/${workerId}`);
    await expect(page.getByRole("button", { name: "Accept mission" })).toBeEnabled();
    await expect(page.getByText(/Why now:/i)).toBeVisible();
    await expect(page.getByText("Acceptance checklist", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Accept mission" }).click();
    await expect(page.getByText(/Mission accepted\. BigBoss locked this brief as your active task\./i)).toBeVisible();
    await expect(page.getByText(/Accepted · BigBoss has locked this brief active./i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Open submission workspace/i })).toBeVisible();
    await page.screenshot({ path: happyEvidencePath, fullPage: true });
  });

  test("unapproved worker sees the approval gate", async ({ page, request }) => {
    const onboardingResponse = await request.post("/api/onboarding", { data: founderSetupPayload });
    expect(onboardingResponse.ok()).toBeTruthy();

    const applicantResponse = await request.post("/api/apply", {
      data: {
        applicantName: "Taylor Writer",
        applicantEmail: `taylor.${Date.now()}@example.com`,
        profileSummary: "I write startup blog posts, but only have limited weekly capacity right now.",
        skillTagsText: "writer",
        sampleUrlsText: "https://example.com/taylor-portfolio",
        desiredRateUsd: 105,
        availabilityHoursPerWeek: 8,
      },
    });

    expect(applicantResponse.ok()).toBeTruthy();
    const applicantResult = (await applicantResponse.json()) as { workerId: string; status: string };

    expect(applicantResult.status).toBe("pending_review");

    await page.goto(`/worker/${applicantResult.workerId}`);
    await expect(page.getByText(/Approval required before BigBoss can dispatch work./i)).toBeVisible();
    await expect(page.getByText(/Current status: pending_review/i)).toBeVisible();
    await page.screenshot({ path: errorEvidencePath, fullPage: true });
  });
});
