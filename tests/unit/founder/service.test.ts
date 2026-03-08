import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createAssignmentRepository } from "@/features/assignments/file-store";
import { createDisputeRepository } from "@/features/disputes/file-store";
import { createFounderService } from "@/features/founder/service";
import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createPayoutRepository } from "@/features/payouts/file-store";
import { createPlanningService } from "@/features/planning/service";
import { createSubmissionRepository } from "@/features/submissions/file-store";
import type { WorkerSourcingAuditEventRecord, WorkerSourcingSnapshot } from "@/features/workers/types";

describe("founderService", () => {
  async function createScopedServices() {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-founder-"));
    const onboardingRepository = createOnboardingRepository(path.join(directory, "onboarding.json"));
    const assignmentRepository = createAssignmentRepository(path.join(directory, "assignments.json"));
    const submissionRepository = createSubmissionRepository(path.join(directory, "submissions.json"));
    const payoutRepository = createPayoutRepository(path.join(directory, "payouts.json"));
    const disputeRepository = createDisputeRepository(path.join(directory, "disputes.json"));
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
          stripeAccountId: "acct_worker_approved",
          payoutConnected: true,
          payoutReady: true,
          canReceiveTasks: true,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
        {
          id: "worker_pending",
          lane: "public_applicant",
          status: "pending_review",
          displayName: "Taylor Applicant",
          email: "taylor@example.com",
          skillTags: ["research"],
          sampleUrls: ["https://example.com/taylor"],
          rateCents: 3000,
          availability: "6h/week",
          stripeAccountId: null,
          payoutConnected: false,
          payoutReady: false,
          canReceiveTasks: false,
          createdAt: "2026-03-01T09:00:00.000Z",
        },
      ],
      applications: [
        {
          id: "application_pending",
          status: "pending_review",
          applicantName: "Taylor Applicant",
          applicantEmail: "taylor@example.com",
          skillTags: ["research"],
          sampleUrls: ["https://example.com/taylor"],
          desiredRateCents: 3000,
          notes: "Needs founder review",
          workerId: "worker_pending",
          workerStatus: "pending_review",
          canReceiveTasks: false,
          createdAt: "2026-03-01T09:00:00.000Z",
        },
      ],
    };
    const workerAuditTrail: WorkerSourcingAuditEventRecord[] = [
      {
        id: "worker_audit_1",
        createdAt: "2026-03-02T09:00:00.000Z",
        actorType: "system",
        actorId: "bigboss",
        subjectType: "worker",
        subjectId: "worker_approved",
        action: "worker_approved_pool",
        payload: { lane: "pre_vetted" },
      },
      {
        id: "application_audit_1",
        createdAt: "2026-03-02T08:00:00.000Z",
        actorType: "worker",
        actorId: "taylor@example.com",
        subjectType: "application",
        subjectId: "application_pending",
        action: "application_submitted",
        payload: { lane: "public_applicant" },
      },
    ];

    return {
      assignmentRepository,
      directory,
      disputeRepository,
      onboardingRepository,
      onboardingService: createOnboardingService(onboardingRepository),
      founderService: createFounderService({
        onboardingRepository,
        assignments: assignmentRepository,
        submissions: submissionRepository,
        payouts: payoutRepository,
        disputes: disputeRepository,
        workerSnapshotProvider: async () => workerSnapshot,
        workerAuditProvider: async () => workerAuditTrail,
      }),
      payoutRepository,
      planningService: createPlanningService(onboardingRepository),
      submissionRepository,
      workerAuditTrail,
      workerSnapshot,
    };
  }

  async function seedFounderState() {
    const scoped = await createScopedServices();
    const onboardingState = await scoped.onboardingService.completeFounderOnboarding({
      companyName: "Acme Indie",
      startupGoal: "Publish 3 SEO articles this week",
      dailyBudgetCapCents: "200",
      maxPayoutPerTaskCents: "60",
      allowedArtifactTypes: ["markdown", "url"],
      assignmentsPaused: false,
    });
    const [firstTask, secondTask] = onboardingState.tasks;
    const companyId = onboardingState.company!.id;

    await scoped.onboardingRepository.writeState({
      ...onboardingState,
      tasks: onboardingState.tasks.map((task, index) => {
        if (index === 0) {
          return {
            ...task,
            status: "assigned",
            updatedAt: "2026-03-03T09:00:00.000Z",
          };
        }

        if (index === 1) {
          return {
            ...task,
            status: "verified_passed",
            updatedAt: "2026-03-03T09:30:00.000Z",
          };
        }

        return task;
      }),
      auditEvents: [
        ...onboardingState.auditEvents,
        {
          id: "audit_manual_planning",
          createdAt: "2026-03-03T07:00:00.000Z",
          companyId,
          actorType: "system",
          actorId: "bigboss",
          subjectType: "company",
          subjectId: companyId,
          action: "planning_backlog_refreshed",
          payload: { trigger: "manual_refresh" },
        },
      ],
    });

    await scoped.assignmentRepository.writeState({
      version: 1,
      assignments: [
        {
          id: "assignment_1",
          companyId,
          taskId: firstTask!.id,
          taskTitle: firstTask!.title,
          expectedArtifactType: firstTask!.expectedArtifactType,
          workerId: "worker_approved",
          workerDisplayName: "Morgan Writer",
          workerLane: "pre_vetted",
          workerStatus: "approved_pool",
          whyNow: firstTask!.whyNow,
          deadline: firstTask!.deadline,
          budgetCapCents: firstTask!.budgetCapCents,
          priority: firstTask!.priority,
          acceptanceChecklist: [...firstTask!.acceptanceChecklist],
          status: "accepted",
          taskStatus: "assigned",
          payoutEligible: false,
          proposedAt: "2026-03-03T08:00:00.000Z",
          respondedAt: "2026-03-03T08:30:00.000Z",
        },
      ],
      auditEvents: [
        {
          id: "assignment_audit_1",
          createdAt: "2026-03-03T08:00:00.000Z",
          companyId,
          actorType: "system",
          actorId: "bigboss",
          subjectType: "assignment",
          subjectId: "assignment_1",
          action: "task_assignment_proposed",
          payload: { taskId: firstTask!.id },
        },
      ],
    });

    await scoped.submissionRepository.writeState({
      version: 1,
      submissions: [
        {
          id: "submission_1",
          companyId,
          assignmentId: "assignment_1",
          taskId: firstTask!.id,
          taskTitle: firstTask!.title,
          workerId: "worker_approved",
          workerDisplayName: "Morgan Writer",
          attemptNumber: 1,
          maxAttempts: 2,
          artifactType: "markdown",
          artifact: {
            markdown: "# Submission",
            url: null,
          },
          verificationStatus: "passed",
          reasons: [],
          payoutEligible: true,
          submittedAt: "2026-03-03T09:00:00.000Z",
          verifiedAt: "2026-03-03T09:05:00.000Z",
          assignmentStatus: "completed",
          taskStatus: "verified_passed",
        },
      ],
      auditEvents: [
        {
          id: "submission_audit_1",
          createdAt: "2026-03-03T09:05:00.000Z",
          companyId,
          actorType: "system",
          actorId: "bigboss",
          subjectType: "verification",
          subjectId: "submission_1",
          action: "verification_completed",
          payload: { status: "passed", taskId: firstTask!.id },
        },
      ],
    });

    await scoped.payoutRepository.writeState({
      version: 1,
      payouts: [
        {
          id: "payout_1",
          companyId,
          taskId: secondTask!.id,
          assignmentId: null,
          submissionId: null,
          workerId: null,
          amountCents: 17000,
          status: "created",
          blockedReason: null,
          verificationStatus: "passed",
          createdAt: new Date().toISOString().slice(0, 10) + "T06:00:00.000Z",
          updatedAt: new Date().toISOString().slice(0, 10) + "T06:00:00.000Z",
        },
      ],
      auditEvents: [
        {
          id: "payout_audit_1",
          createdAt: "2026-03-03T10:00:00.000Z",
          companyId,
          actorType: "system",
          actorId: "bigboss",
          subjectType: "payout",
          subjectId: "payout_1",
          action: "payout_created",
          payload: { taskId: secondTask!.id, amountCents: 17000 },
        },
      ],
    });

    await scoped.disputeRepository.writeState({
      version: 1,
      disputes: [
        {
          id: "dispute_1",
          companyId,
          taskId: secondTask!.id,
          assignmentId: "assignment_missing",
          submissionId: "submission_missing",
          workerId: "worker_pending",
          workerReason: "Need founder review",
          status: "open",
          taskStatusBeforeFreeze: "verified_failed",
          openedAt: "2026-03-03T11:00:00.000Z",
          reviewedAt: null,
          resolutionOutcome: null,
          resolutionNotes: null,
        },
      ],
      auditEvents: [
        {
          id: "dispute_audit_1",
          createdAt: "2026-03-03T11:00:00.000Z",
          companyId,
          actorType: "worker",
          actorId: "worker_pending",
          subjectType: "dispute",
          subjectId: "dispute_1",
          action: "dispute_opened",
          payload: { taskId: secondTask!.id },
        },
      ],
    });

    return {
      ...scoped,
      companyId,
      firstTask: firstTask!,
      secondTask: secondTask!,
    };
  }

  it("aggregates founder dashboard counts and budget from persisted state", async () => {
    const scoped = await seedFounderState();

    try {
      const snapshot = await scoped.founderService.getDashboardSnapshot();

      expect(snapshot.controls).toEqual({
        assignmentsPaused: false,
        payoutsFrozen: false,
        goalArchived: false,
      });
      expect(snapshot.counts.pendingPayouts).toBe(1);
      expect(snapshot.counts.openDisputes).toBe(1);
      expect(snapshot.counts.tasksByState.find((entry) => entry.key === "assigned")?.count).toBe(1);
      expect(snapshot.counts.tasksByState.find((entry) => entry.key === "verified_passed")?.count).toBe(1);
      expect(snapshot.counts.workerStatuses.find((entry) => entry.key === "approved_pool")?.count).toBe(1);
      expect(snapshot.counts.workerStatuses.find((entry) => entry.key === "pending_review")?.count).toBe(1);
      expect(snapshot.counts.pendingPayouts).toBe(
        snapshot.counts.verificationOutcomes.find((entry) => entry.key === "passed")!.count,
      );
      expect(snapshot.budget.dailyCapCents).toBe(20_000);
      expect(snapshot.budget.spentTodayCents).toBe(17_000);
      expect(snapshot.budget.remainingTodayCents).toBe(3_000);
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });

  it("persists founder pause and payout freeze toggles via founder service", async () => {
    const scoped = await createScopedServices();

    try {
      await scoped.onboardingService.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown", "url"],
        assignmentsPaused: false,
      });

      const paused = await scoped.founderService.setAssignmentsPaused(true);
      expect(paused.state.founderPolicy?.assignmentsPaused).toBe(true);

      const frozen = await scoped.founderService.setPayoutsFrozen(true);
      expect(frozen.state.founderPolicy?.payoutsFrozen).toBe(true);

      const persisted = await scoped.onboardingRepository.readState();
      expect(persisted.founderPolicy?.assignmentsPaused).toBe(true);
      expect(persisted.founderPolicy?.payoutsFrozen).toBe(true);
      expect(persisted.auditEvents.some((event) => event.action === "founder_pause_enabled")).toBe(true);
      expect(persisted.auditEvents.some((event) => event.action === "founder_payout_freeze_enabled")).toBe(true);
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });

  it("archives the founder goal and causes planning ticks to skip future refreshes", async () => {
    const scoped = await createScopedServices();

    try {
      await scoped.onboardingService.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown", "url"],
        assignmentsPaused: false,
      });

      const archiveResult = await scoped.founderService.archiveCurrentGoal();
      expect(scoped.founderService.getCurrentGoalArchiveEvent(archiveResult.state)?.action).toBe("goal_archived");

      const tickResult = await scoped.planningService.runPlanningTick({
        now: new Date("2026-03-04T10:00:00.000Z"),
      });

      expect(tickResult.status).toBe("skipped_goal_archived");
      expect(tickResult.state.auditEvents.at(-1)?.action).toBe("planning_skipped_goal_archived");

      const snapshot = await scoped.founderService.getDashboardSnapshot();
      expect(snapshot.goal.archived).toBe(true);
      expect(snapshot.controls.goalArchived).toBe(true);
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });

  it("returns immutable audit rows and filters by entity type and event type", async () => {
    const scoped = await seedFounderState();

    try {
      const filtered = await scoped.founderService.getDashboardSnapshot({
        entityType: "payout",
        eventType: "payout_created",
      });

      expect(filtered.auditCenter.totalRows).toBeGreaterThan(filtered.auditCenter.rows.length);
      expect(filtered.auditCenter.rows).toHaveLength(1);
      expect(filtered.auditCenter.rows[0]).toMatchObject({
        entityType: "payout",
        eventType: "payout_created",
        source: "payouts",
      });
      expect(Object.isFrozen(filtered.auditCenter.rows[0])).toBe(true);
      expect(Object.isFrozen(filtered.auditCenter.rows[0]?.payload)).toBe(true);
      expect(() => {
        (filtered.auditCenter.rows[0]!.payload as Record<string, unknown>).taskId = "mutated";
      }).toThrow();
      expect(filtered.auditCenter.availableEntityTypes).toContain("payout");
      expect(filtered.auditCenter.availableEventTypes).toContain("payout_created");
    } finally {
      await rm(scoped.directory, { recursive: true, force: true });
    }
  });
});
