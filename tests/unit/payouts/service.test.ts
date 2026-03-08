import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createAssignmentRepository, createAssignmentService } from "@/features/assignments";
import { createDisputeRepository, createDisputeService } from "@/features/disputes";
import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createPayoutRepository, createPayoutService } from "@/features/payouts";
import { createSubmissionRepository, createSubmissionService } from "@/features/submissions";
import type { WorkerSourcingSnapshot } from "@/features/workers/types";

describe("payoutService", () => {
  async function createScopedServices(workerSnapshot: WorkerSourcingSnapshot) {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-payouts-unit-"));
    const onboardingRepository = createOnboardingRepository(path.join(directory, "onboarding.json"));
    const assignmentRepository = createAssignmentRepository(path.join(directory, "assignments.json"));
    const submissionRepository = createSubmissionRepository(path.join(directory, "submissions.json"));
    const disputeRepository = createDisputeRepository(path.join(directory, "disputes.json"));
    const payoutRepository = createPayoutRepository(path.join(directory, "payouts.json"));
    const workerSnapshotProvider = async () => workerSnapshot;

    return {
      directory,
      payoutRepository,
      onboardingService: createOnboardingService(onboardingRepository),
      assignmentService: createAssignmentService({
        repository: assignmentRepository,
        onboardingRepository,
        workerSnapshotProvider,
      }),
      submissionService: createSubmissionService({
        repository: submissionRepository,
        assignments: assignmentRepository,
        onboardingRepository,
      }),
      disputeService: createDisputeService({
        repository: disputeRepository,
        assignments: assignmentRepository,
        submissions: submissionRepository,
        onboardingRepository,
      }),
      payoutService: createPayoutService({
        repository: payoutRepository,
        disputes: disputeRepository,
        assignments: assignmentRepository,
        submissions: submissionRepository,
        onboardingRepository,
        workerSnapshotProvider,
      }),
    };
  }

  async function seedPassedSubmission(workerSnapshot: WorkerSourcingSnapshot) {
    const scoped = await createScopedServices(workerSnapshot);
    const onboardingState = await scoped.onboardingService.completeFounderOnboarding({
      companyName: "Acme Indie",
      startupGoal: "Publish 3 SEO articles this week",
      dailyBudgetCapCents: "200",
      maxPayoutPerTaskCents: "60",
      allowedArtifactTypes: ["markdown", "url"],
      assignmentsPaused: false,
    });
    const task = onboardingState.tasks[0]!;
    const proposal = await scoped.assignmentService.createAssignmentProposal({
      taskId: task.id,
      workerId: workerSnapshot.workers[0]!.id,
      now: new Date("2026-03-02T10:00:00.000Z"),
    });

    await scoped.assignmentService.respondToAssignment({
      assignmentId: proposal.assignment.id,
      workerId: workerSnapshot.workers[0]!.id,
      decision: "accept",
      now: new Date("2026-03-02T12:00:00.000Z"),
    });

    await scoped.submissionService.submitArtifact({
      assignmentId: proposal.assignment.id,
      workerId: workerSnapshot.workers[0]!.id,
      artifactType: "markdown",
      markdown: `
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
`.repeat(3),
      now: new Date("2026-03-03T09:00:00.000Z"),
    });

    return {
      ...scoped,
      taskId: task.id,
      assignmentId: proposal.assignment.id,
    };
  }

  it("creates a payout only for passed, payout-ready work within remaining budget", async () => {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_ready",
          lane: "pre_vetted",
          status: "approved_pool",
          displayName: "Morgan Writer",
          email: "morgan@example.com",
          skillTags: ["content_writing", "seo"],
          sampleUrls: ["https://example.com/morgan"],
          rateCents: 4500,
          availability: "20h/week",
          stripeAccountId: "acct_worker_ready",
          payoutConnected: true,
          payoutReady: true,
          canReceiveTasks: true,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
      ],
      applications: [],
    };
    const scoped = await seedPassedSubmission(workerSnapshot);

    try {
      const result = await scoped.payoutService.createPayout({
        taskId: scoped.taskId,
        now: new Date("2026-03-03T10:00:00.000Z"),
      });

      expect(result.payout).toMatchObject({
        task_id: scoped.taskId,
        worker_id: "worker_ready",
        amount_cents: 4000,
        status: "created",
        blocked_reason: null,
        verification_status: "passed",
      });
      expect(result.budget).toEqual({
        daily_budget_cap_cents: 20000,
        spent_today_cents: 0,
        remaining_daily_budget_cents: 16000,
      });

      const state = await scoped.payoutService.getState();
      expect(state.auditEvents.at(-1)?.action).toBe("payout_created");

      const onboardingState = await scoped.onboardingService.getState();
      expect(onboardingState.tasks.find((entry) => entry.id === scoped.taskId)?.status).toBe("paid");
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });

  it("blocks payout when founder pause mode is enabled", async () => {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_ready",
          lane: "pre_vetted",
          status: "approved_pool",
          displayName: "Morgan Writer",
          email: "morgan@example.com",
          skillTags: ["content_writing", "seo"],
          sampleUrls: ["https://example.com/morgan"],
          rateCents: 4500,
          availability: "20h/week",
          stripeAccountId: "acct_worker_ready",
          payoutConnected: true,
          payoutReady: true,
          canReceiveTasks: true,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
      ],
      applications: [],
    };
    const scoped = await seedPassedSubmission(workerSnapshot);

    try {
      await scoped.onboardingService.setFounderPauseMode(true);

      const result = await scoped.payoutService.createPayout({
        taskId: scoped.taskId,
        now: new Date("2026-03-03T10:00:00.000Z"),
      });

      expect(result.payout.status).toBe("blocked");
      expect(result.payout.blocked_reason).toBe("payout_blocked_paused");

      const state = await scoped.payoutService.getState();
      expect(state.auditEvents.at(-1)?.action).toBe("payout_blocked_paused");
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });

  it("blocks payout above the remaining daily budget", async () => {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_ready",
          lane: "pre_vetted",
          status: "approved_pool",
          displayName: "Morgan Writer",
          email: "morgan@example.com",
          skillTags: ["content_writing", "seo"],
          sampleUrls: ["https://example.com/morgan"],
          rateCents: 4500,
          availability: "20h/week",
          stripeAccountId: "acct_worker_ready",
          payoutConnected: true,
          payoutReady: true,
          canReceiveTasks: true,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
      ],
      applications: [],
    };
    const scoped = await seedPassedSubmission(workerSnapshot);

    try {
      await scoped.payoutRepository.writeState({
        version: 1,
        payouts: [
          {
            id: "payout_existing",
            companyId: "company_existing",
            taskId: "task_other",
            assignmentId: "assignment_other",
            submissionId: "submission_other",
            workerId: "worker_other",
            amountCents: 17000,
            status: "created",
            blockedReason: null,
            verificationStatus: "passed",
            createdAt: "2026-03-03T08:00:00.000Z",
            updatedAt: "2026-03-03T08:00:00.000Z",
          },
        ],
        auditEvents: [],
      });

      const second = await scoped.payoutService.createPayout({
        taskId: scoped.taskId,
        now: new Date("2026-03-03T10:30:00.000Z"),
      });

      expect(second.payout.status).toBe("blocked");
      expect(second.payout.blocked_reason).toBe("payout_blocked_daily_budget");
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });

  it("blocks payout when the worker is not payout-ready", async () => {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_not_ready",
          lane: "pre_vetted",
          status: "approved_pool",
          displayName: "Riley Writer",
          email: "riley@example.com",
          skillTags: ["content_writing", "seo"],
          sampleUrls: ["https://example.com/riley"],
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
    const scoped = await seedPassedSubmission(workerSnapshot);

    try {
      const result = await scoped.payoutService.createPayout({
        taskId: scoped.taskId,
        now: new Date("2026-03-03T10:00:00.000Z"),
      });

      expect(result.payout.status).toBe("blocked");
      expect(result.payout.blocked_reason).toBe("payout_blocked_worker_not_ready");
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });
});
