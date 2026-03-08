import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createAssignmentRepository, createAssignmentService } from "@/features/assignments";
import { createDisputeRepository } from "@/features/disputes";
import { createFounderService } from "@/features/founder";
import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createPayoutRepository } from "@/features/payouts";
import { createPlanningService } from "@/features/planning";
import { createSubmissionRepository, createSubmissionService } from "@/features/submissions";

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

describe("founder dashboard audit integration", () => {
  async function createScopedEnvironment() {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-founder-dashboard-"));
    const onboardingRepository = createOnboardingRepository(path.join(directory, "onboarding.json"));
    const assignmentRepository = createAssignmentRepository(path.join(directory, "assignments.json"));
    const submissionRepository = createSubmissionRepository(path.join(directory, "submissions.json"));
    const payoutRepository = createPayoutRepository(path.join(directory, "payouts.json"));
    const disputeRepository = createDisputeRepository(path.join(directory, "disputes.json"));
    const workerStatePath = path.join(directory, "workers.json");

    await writeFile(
      workerStatePath,
      JSON.stringify(
        {
          company: {
            id: "company_single_tenant",
            name: "BigBoss",
            founderName: "BigBoss Founder",
            founderEmail: "founder@bigboss.local",
            businessGoal: "Publish content that grows a profitable startup.",
          },
          founderPolicy: {
            id: "policy_single_tenant",
            companyId: "company_single_tenant",
            dailyBudgetCapCents: 50000,
            maxPayoutPerTaskCents: 10000,
            assignmentsPaused: false,
            payoutsFrozen: false,
            allowedArtifactTypes: ["markdown", "url"],
          },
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
               payoutReady: true,
               createdAt: "2026-03-01T10:00:00.000Z",
               updatedAt: "2026-03-01T10:00:00.000Z",
            },
          ],
          applications: [],
          auditEvents: [],
        },
        null,
        2,
      ),
      "utf8",
    );

    const onboardingService = createOnboardingService(onboardingRepository);
    const planningService = createPlanningService(onboardingRepository);
    const assignmentService = createAssignmentService({
      repository: assignmentRepository,
      onboardingRepository,
      workerSnapshotProvider: async () => ({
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
      }),
    });
    const submissionService = createSubmissionService({
      repository: submissionRepository,
      assignments: assignmentRepository,
      onboardingRepository,
    });
    const founderService = createFounderService({
      onboardingRepository,
      assignments: assignmentRepository,
      submissions: submissionRepository,
      payouts: payoutRepository,
      disputes: disputeRepository,
      workerSnapshotProvider: async () => ({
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
      }),
      workerAuditProvider: async () => [],
    });

    return {
      assignmentService,
      directory,
      founderService,
      onboardingService,
      planningService,
      submissionService,
      async cleanup() {
        await rm(directory, { recursive: true, force: true });
      },
    };
  }

  it("filters immutable audit rows and reports founder dashboard counts", async () => {
    const scoped = await createScopedEnvironment();

    try {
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
        workerId: "worker_ready",
        now: new Date("2026-03-02T10:00:00.000Z"),
      });

      await scoped.assignmentService.respondToAssignment({
        assignmentId: proposal.assignment.id,
        workerId: "worker_ready",
        decision: "accept",
        now: new Date("2026-03-02T12:00:00.000Z"),
      });
      await scoped.submissionService.submitArtifact({
        assignmentId: proposal.assignment.id,
        workerId: "worker_ready",
        artifactType: "markdown",
        markdown: passingMarkdownArtifact,
        now: new Date("2026-03-03T09:00:00.000Z"),
      });
      await scoped.onboardingService.setFounderPayoutFreezeMode(true);

      const snapshot = await scoped.founderService.getDashboardSnapshot({
        entityType: "verification",
        eventType: "verification_completed",
      });

      expect(snapshot.counts.pendingPayouts).toBe(1);
      expect(snapshot.counts.tasksByState.some((metric) => metric.key === "verified_passed" && metric.count >= 1)).toBe(true);
      expect(snapshot.counts.verificationOutcomes.some((metric) => metric.key === "passed" && metric.count >= 1)).toBe(true);
      expect(snapshot.controls.payoutsFrozen).toBe(true);
      expect(snapshot.auditCenter.rows.length).toBeGreaterThan(0);
      expect(snapshot.auditCenter.rows.every((row) => row.entityType === "verification")).toBe(true);
      expect(snapshot.auditCenter.rows.every((row) => row.eventType === "verification_completed")).toBe(true);
      expect(snapshot.auditCenter.rows.every((row) => Object.isFrozen(row))).toBe(true);
      expect(snapshot.auditCenter.rows.every((row) => Object.isFrozen(row.payload))).toBe(true);
    } finally {
      await scoped.cleanup();
    }
  });

  it("archives a goal and blocks future planning ticks from creating work", async () => {
    const scoped = await createScopedEnvironment();

    try {
      await scoped.onboardingService.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown", "url"],
        assignmentsPaused: false,
      });

      await scoped.founderService.archiveCurrentGoal();
      const result = await scoped.planningService.runPlanningTick({
        now: new Date("2026-03-04T10:00:00.000Z"),
      });

      expect(result.status).toBe("skipped_goal_archived");
      expect(result.createdTasks).toHaveLength(0);
      expect(result.state.auditEvents.at(-1)?.action).toBe("planning_skipped_goal_archived");
    } finally {
      await scoped.cleanup();
    }
  });
});
