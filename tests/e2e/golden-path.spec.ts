import { readFile } from "node:fs/promises";
import path from "node:path";

import { expect, test } from "@playwright/test";

import {
  founderSetupFormValues,
  passingMarkdownArtifact,
} from "../fixtures/golden-path";
import { seedGoldenPathState } from "../../scripts/demo/runtime";

const goldenPathFrameDir = ".sisyphus/tmp/golden-path-frames";

test.use({ video: "on" });

async function readOnboardingState() {
  const onboardingPath = process.env.BIGBOSS_ONBOARDING_STATE_PATH ?? path.join(process.cwd(), ".sisyphus", "tmp", "founder-onboarding-state.json");
  const raw = await readFile(onboardingPath, "utf8");

  return JSON.parse(raw) as {
    tasks: Array<{ id: string }>;
  };
}

test("golden path carries founder setup through payout and founder controls", async ({ page, request }) => {
  test.setTimeout(120_000);
  await request.post("/api/test/reset");

  try {
    await page.goto("/onboarding");
    await page.getByLabel("Company name").fill(founderSetupFormValues.companyName);
    await page.getByLabel("Startup goal").fill(founderSetupFormValues.startupGoal);
    await page.getByLabel("Daily budget cap ($)").fill(founderSetupFormValues.dailyBudgetCapUsd);
    await page.getByLabel("Max payout per task ($)").fill(founderSetupFormValues.maxPayoutPerTaskUsd);
    await page.getByRole("button", { name: /Markdown brief/i }).click();
    await page.getByRole("button", { name: /Published URL/i }).click();
    await page.getByText(/Launch live/i).click();
    await page.getByRole("button", { name: /Build my first backlog/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: founderSetupFormValues.companyName })).toBeVisible();
    await expect(page.getByText(/Pending payouts/i)).toBeVisible();
    await page.screenshot({ path: `${goldenPathFrameDir}/01-founder-dashboard.png`, fullPage: true });

    const onboardingState = await readOnboardingState();
    expect(onboardingState.tasks[0]?.id).toBeTruthy();

    const seeded = await seedGoldenPathState({ reset: false, seedFounder: false, stage: "proposal" });
    expect(seeded.tasks.primary?.id).toBe(onboardingState.tasks[0]?.id);
    expect(seeded.workers.preVetted?.payoutReady).toBe(true);
    expect(seeded.workers.preVetted?.stripeAccountId).toMatch(/^acct_/);
    expect(seeded.workers.publicApplicant?.status).toBe("approved_pool");
    expect(seeded.assignments.primary?.status).toBe("proposed");
    expect(seeded.dashboard.workerStatuses.some((metric) => metric.key === "approved_pool" && metric.count >= 2)).toBe(true);
    expect(seeded.dashboard.applicationStatuses.some((metric) => metric.key === "approved_pool" && metric.count >= 1)).toBe(true);

    await page.goto(`/worker/${seeded.workers.preVetted?.id}`);
    await expect(page.getByText(seeded.assignments.primary?.taskTitle ?? "")).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept mission" })).toBeEnabled({ timeout: 15_000 });
    await page.screenshot({ path: `${goldenPathFrameDir}/02-worker-inbox.png`, fullPage: true });
    await page.getByRole("button", { name: "Accept mission" }).click();
    await expect(page.getByText(/Mission accepted\. BigBoss locked this brief as your active task\./i)).toBeVisible();
    const submissionLink = page.getByRole("link", { name: /Open submission workspace/i });
    await expect(submissionLink).toBeVisible();
    await submissionLink.click();

    await expect(page).toHaveURL(new RegExp(`/worker/${seeded.workers.preVetted?.id}/submission$`));
    await expect(page.getByRole("button", { name: /Submit for verification/i })).toBeEnabled();
    await page.getByLabel("Markdown artifact").fill(passingMarkdownArtifact);
    await page.screenshot({ path: `${goldenPathFrameDir}/03-submission-workspace.png`, fullPage: true });
    await page.getByRole("button", { name: /Submit for verification/i }).click();
    await expect(page.getByText("Verification finished with status passed.")).toBeVisible();
    await expect(page.getByText(/Payout eligibility/i)).toBeVisible();
    await expect(page.getByText("eligible")).toBeVisible();
    await page.screenshot({ path: `${goldenPathFrameDir}/04-verification-passed.png`, fullPage: true });

    const payoutResponse = await request.post("/api/payouts", {
      data: {
        taskId: seeded.tasks.primary?.id,
      },
    });
    expect(payoutResponse.status()).toBe(201);
    const payoutPayload = (await payoutResponse.json()) as { payout: { status: string } };
    expect(payoutPayload.payout.status).toBe("created");

    await page.goto("/dashboard");
    await expect(page.locator(".bb-metric-card").filter({ hasText: "Pending payouts" })).toContainText("0");
    await expect(page.locator(".bb-summary-card").filter({ hasText: "Payout status" })).toContainText("1");
    await expect(page.locator(".bb-command-status").filter({ hasText: "Worker record statuses" })).toContainText("2");

    await page.getByRole("button", { name: /Freeze payouts/i }).click();
    await expect(page.getByRole("status")).toContainText(/Payouts frozen/i);
    await page.getByRole("button", { name: /Pause assignments/i }).click();
    await expect(page.getByRole("status")).toContainText(/Assignments paused/i);

    await page.selectOption('select[name="entity"]', "payout");
    await page.selectOption('select[name="event"]', "payout_created");
    await page.getByRole("button", { name: /Apply filters/i }).click();
    await expect(page.locator(".bb-ledger-row").filter({ hasText: "Payout Created" })).toHaveCount(2);
    await expect(page.getByText(/Payout freeze active/i)).toBeVisible();
    await expect(page.getByText(/Assignments paused/i).first()).toBeVisible();
    await page.screenshot({ path: `${goldenPathFrameDir}/05-founder-controls-audit.png`, fullPage: true });
  } finally {
    await page.close().catch(() => undefined);
  }
});
