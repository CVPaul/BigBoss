import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createAssignmentRepository, createAssignmentService } from "@/features/assignments";
import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createSubmissionRepository, createSubmissionService } from "@/features/submissions";
import type { WorkerSourcingSnapshot } from "@/features/workers/types";

describe("submission integration", () => {
  async function createScopedServices(workerSnapshot: WorkerSourcingSnapshot) {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-submissions-"));
    const onboardingRepository = createOnboardingRepository(path.join(directory, "onboarding.json"));
    const assignmentRepository = createAssignmentRepository(path.join(directory, "assignments.json"));
    const submissionRepository = createSubmissionRepository(path.join(directory, "submissions.json"));

    return {
      directory,
      onboardingService: createOnboardingService(onboardingRepository),
      assignmentService: createAssignmentService({
        repository: assignmentRepository,
        onboardingRepository,
        workerSnapshotProvider: async () => workerSnapshot,
      }),
      submissionService: createSubmissionService({
        repository: submissionRepository,
        assignments: assignmentRepository,
        onboardingRepository,
      }),
    };
  }

  async function seedAcceptedAssignment() {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_approved",
          lane: "pre_vetted",
          status: "approved_pool",
          displayName: "Morgan Writer",
          email: "morgan@example.com",
          skillTags: ["content_writing", "seo"],
          sampleUrls: ["https://example.com/morgan"],
          rateCents: 4500,
          availability: "20h/week",
          stripeAccountId: null,
          payoutConnected: false,
          payoutReady: false,
          canReceiveTasks: true,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
      ],
      applications: [],
    };
    const scoped = await createScopedServices(workerSnapshot);

    const onboardingState = await scoped.onboardingService.completeFounderOnboarding({
      companyName: "Acme Indie",
      startupGoal: "Publish 3 SEO articles this week",
      dailyBudgetCapCents: "200",
      maxPayoutPerTaskCents: "60",
      allowedArtifactTypes: ["markdown", "url"],
      assignmentsPaused: false,
    });
    const proposal = await scoped.assignmentService.createAssignmentProposal({
      taskId: onboardingState.tasks[0]!.id,
      workerId: "worker_approved",
      now: new Date("2026-03-02T10:00:00.000Z"),
    });

    await scoped.assignmentService.respondToAssignment({
      assignmentId: proposal.assignment.id,
      workerId: "worker_approved",
      decision: "accept",
      now: new Date("2026-03-02T12:00:00.000Z"),
    });

    return {
      ...scoped,
      assignmentId: proposal.assignment.id,
      tasks: onboardingState.tasks,
    };
  }

  it("marks payout eligibility true on passed markdown verification", async () => {
    const scoped = await seedAcceptedAssignment();

    try {
      const markdown = `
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

      const result = await scoped.submissionService.submitArtifact({
        assignmentId: scoped.assignmentId,
        workerId: "worker_approved",
        artifactType: "markdown",
        markdown,
        now: new Date("2026-03-03T09:00:00.000Z"),
      });

      expect(result.submission.verification.status).toBe("passed");
      expect(result.submission.verification.payout_eligible).toBe(true);

      const workspace = await scoped.submissionService.getWorkerSubmissionWorkspace("worker_approved");
      expect(workspace.workspaceState).toBe("completed");
      expect(workspace.assignment?.latest_submission?.verification.status).toBe("passed");
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });

  it("fails unreachable url submission and preserves payout ineligible state", async () => {
    const scoped = await seedAcceptedAssignment();
    let urlTaskScoped: Awaited<ReturnType<typeof createScopedServices>> | null = null;

    try {
      urlTaskScoped = await createScopedServices({
        companyId: "company_1",
        workers: [
          {
            id: "worker_approved",
            lane: "pre_vetted",
            status: "approved_pool",
            displayName: "Morgan Writer",
            email: "morgan@example.com",
            skillTags: ["content_writing", "seo"],
            sampleUrls: ["https://example.com/morgan"],
            rateCents: 4500,
            availability: "20h/week",
            stripeAccountId: null,
            payoutConnected: false,
            payoutReady: false,
            canReceiveTasks: true,
            createdAt: "2026-03-01T10:00:00.000Z",
          },
        ],
        applications: [],
      });

      await urlTaskScoped.onboardingService.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown", "url"],
        assignmentsPaused: false,
      });
      const urlTaskState = await urlTaskScoped.onboardingService.getState();
      const urlProposal = await urlTaskScoped.assignmentService.createAssignmentProposal({
        taskId: urlTaskState.tasks[1]!.id,
        workerId: "worker_approved",
        now: new Date("2026-03-02T10:00:00.000Z"),
      });
      await urlTaskScoped.assignmentService.respondToAssignment({
        assignmentId: urlProposal.assignment.id,
        workerId: "worker_approved",
        decision: "accept",
        now: new Date("2026-03-02T12:00:00.000Z"),
      });

      const result = await urlTaskScoped.submissionService.submitArtifact({
        assignmentId: urlProposal.assignment.id,
        workerId: "worker_approved",
        artifactType: "url",
        url: "https://invalid.example.test/draft",
        now: new Date("2026-03-03T09:00:00.000Z"),
        fetchUrlContent: async () => ({
          reachable: false,
          statusCode: 404,
          body: "",
        }),
      });

      expect(result.submission.verification.status).toBe("failed");
      expect(result.submission.verification.payout_eligible).toBe(false);
      expect(result.submission.verification.reasons).toEqual([
        expect.objectContaining({
          code: "url_unreachable",
        }),
      ]);

      const workspace = await urlTaskScoped.submissionService.getWorkerSubmissionWorkspace("worker_approved");
      expect(workspace.workspaceState).toBe("retry_blocked");
      expect(workspace.assignment?.latest_submission?.verification.status).toBe("failed");
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
      if (urlTaskScoped) {
        await rm(urlTaskScoped.directory, { recursive: true, force: true });
      }
    }
  });

  it("increments attempts and enforces max retry policy after repeated rework results", async () => {
    const scoped = await seedAcceptedAssignment();

    try {
      for (const [index, now] of [
        "2026-03-03T09:00:00.000Z",
        "2026-03-03T10:00:00.000Z",
        "2026-03-03T11:00:00.000Z",
      ].entries()) {
        await scoped.submissionService.submitArtifact({
          assignmentId: scoped.assignmentId,
          workerId: "worker_approved",
          artifactType: "markdown",
          markdown: `# Overview\n\nThis draft mentions the audience and founders but skips the required checklist coverage heading. It repeats enough content to clear the length gate while still missing ranked leverage detail and a direct recommendation. `.repeat(
            6,
          ) + `attempt ${index + 1}`,
          now: new Date(now),
        });
      }

      const state = await scoped.submissionService.getState();
      expect(state.submissions).toHaveLength(3);
      expect(state.submissions.at(-1)?.attemptNumber).toBe(3);
      expect(state.submissions.at(-1)?.verificationStatus).toBe("failed");
      expect(state.submissions.at(-1)?.reasons.map((reason) => reason.code)).toContain("max_attempts_reached");

      const workspace = await scoped.submissionService.getWorkerSubmissionWorkspace("worker_approved");
      expect(workspace.workspaceState).toBe("retry_blocked");
      expect(workspace.assignment?.can_submit).toBe(false);
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });
});
