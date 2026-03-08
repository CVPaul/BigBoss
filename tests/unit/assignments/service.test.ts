import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createAssignmentRepository, createAssignmentService } from "@/features/assignments";
import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import type { WorkerSourcingSnapshot } from "@/features/workers/types";

describe("assignmentService", () => {
  async function createScopedServices(workerSnapshot: WorkerSourcingSnapshot) {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-assignments-"));
    const onboardingRepository = createOnboardingRepository(path.join(directory, "onboarding.json"));
    const assignmentRepository = createAssignmentRepository(path.join(directory, "assignments.json"));

    return {
      assignmentService: createAssignmentService({
        repository: assignmentRepository,
        onboardingRepository,
        workerSnapshotProvider: async () => workerSnapshot,
      }),
      directory,
      onboardingService: createOnboardingService(onboardingRepository),
    };
  }

  async function seedOnboarding(onboardingService: ReturnType<typeof createOnboardingService>) {
    return onboardingService.completeFounderOnboarding({
      companyName: "Acme Indie",
      startupGoal: "Publish 3 SEO articles this week",
      dailyBudgetCapCents: "200",
      maxPayoutPerTaskCents: "60",
      allowedArtifactTypes: ["markdown", "url"],
      assignmentsPaused: false,
    });
  }

  it("creates an assignment proposal for an approved worker and records accept audit events", async () => {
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
    const { directory, onboardingService, assignmentService } = await createScopedServices(workerSnapshot);

    try {
      const onboardingState = await seedOnboarding(onboardingService);
      const task = onboardingState.tasks[0];

      const candidates = await assignmentService.listAssignableWorkers();
      expect(candidates).toEqual([
        expect.objectContaining({
          id: "worker_approved",
          status: "approved_pool",
        }),
      ]);

      const proposal = await assignmentService.createAssignmentProposal({
        taskId: task.id,
        workerId: "worker_approved",
        now: new Date("2026-03-02T10:00:00.000Z"),
      });

      expect(proposal.assignment).toMatchObject({
        task_id: task.id,
        worker_id: "worker_approved",
        why_now: task.whyNow,
        deadline: task.deadline,
        budget_cap: task.budgetCapCents,
        priority: task.priority,
        acceptance_checklist: task.acceptanceChecklist,
        status: "proposed",
        task_status: "assigned",
        payout_eligible: false,
      });

      const accepted = await assignmentService.respondToAssignment({
        assignmentId: proposal.assignment.id,
        workerId: "worker_approved",
        decision: "accept",
        now: new Date("2026-03-02T12:00:00.000Z"),
      });

      expect(accepted.assignment).toMatchObject({
        id: proposal.assignment.id,
        status: "accepted",
        task_status: "assigned",
        payout_eligible: false,
      });

      const inbox = await assignmentService.getWorkerInbox("worker_approved");
      expect(inbox.inboxState).toBe("accepted");
      expect(inbox.currentAssignment?.status).toBe("accepted");

      const state = await assignmentService.getState();
      expect(state.auditEvents.map((event) => event.action)).toEqual([
        "worker_selected",
        "task_assignment_proposed",
        "task_assigned",
        "task_accepted",
      ]);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("blocks assignment proposals for workers who are not approved", async () => {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_pending",
          lane: "public_applicant",
          status: "pending_review",
          displayName: "Taylor Applicant",
          email: "taylor@example.com",
          skillTags: ["content_writing"],
          sampleUrls: ["https://example.com/taylor"],
          rateCents: 6000,
          availability: "8h/week",
          stripeAccountId: null,
          payoutConnected: false,
          payoutReady: false,
          canReceiveTasks: false,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
      ],
      applications: [],
    };
    const { directory, onboardingService, assignmentService } = await createScopedServices(workerSnapshot);

    try {
      const onboardingState = await seedOnboarding(onboardingService);

      await expect(
        assignmentService.createAssignmentProposal({
          taskId: onboardingState.tasks[0].id,
          workerId: "worker_pending",
        }),
      ).rejects.toThrow("Only approved_pool workers can receive assignment proposals.");

      const state = await assignmentService.getState();
      expect(state.assignments).toHaveLength(0);
      expect(state.auditEvents).toHaveLength(0);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("declining an assignment clears the active task state and keeps payout eligibility false", async () => {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_decline",
          lane: "pre_vetted",
          status: "approved_pool",
          displayName: "Jamie Researcher",
          email: "jamie@example.com",
          skillTags: ["research", "seo"],
          sampleUrls: ["https://example.com/jamie"],
          rateCents: 5000,
          availability: "16h/week",
          stripeAccountId: null,
          payoutConnected: false,
          payoutReady: false,
          canReceiveTasks: true,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
      ],
      applications: [],
    };
    const { directory, onboardingService, assignmentService } = await createScopedServices(workerSnapshot);

    try {
      const onboardingState = await seedOnboarding(onboardingService);
      const proposal = await assignmentService.createAssignmentProposal({
        taskId: onboardingState.tasks[0].id,
        workerId: "worker_decline",
      });

      const declined = await assignmentService.respondToAssignment({
        assignmentId: proposal.assignment.id,
        workerId: "worker_decline",
        decision: "decline",
      });

      expect(declined.assignment).toMatchObject({
        status: "declined",
        task_status: "created",
        payout_eligible: false,
      });

      const inbox = await assignmentService.getWorkerInbox("worker_decline");
      expect(inbox.inboxState).toBe("empty");
      expect(inbox.currentAssignment).toBeNull();

      const state = await assignmentService.getState();
      expect(state.auditEvents.at(-1)?.action).toBe("task_declined");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("blocks a public applicant from receiving a second active assignment", async () => {
    const workerSnapshot: WorkerSourcingSnapshot = {
      companyId: "company_1",
      workers: [
        {
          id: "worker_public",
          lane: "public_applicant",
          status: "approved_pool",
          displayName: "Avery Applicant",
          email: "avery@example.com",
          skillTags: ["content_writing", "seo"],
          sampleUrls: ["https://example.com/avery"],
          rateCents: 4500,
          availability: "18h/week",
          stripeAccountId: null,
          payoutConnected: false,
          payoutReady: false,
          canReceiveTasks: true,
          createdAt: "2026-03-01T10:00:00.000Z",
        },
      ],
      applications: [],
    };
    const { directory, onboardingService, assignmentService } = await createScopedServices(workerSnapshot);

    try {
      const onboardingState = await seedOnboarding(onboardingService);
      await assignmentService.createAssignmentProposal({
        taskId: onboardingState.tasks[0].id,
        workerId: "worker_public",
      });

      await expect(
        assignmentService.createAssignmentProposal({
          taskId: onboardingState.tasks[1].id,
          workerId: "worker_public",
        }),
      ).rejects.toThrow("Public applicant workers cannot hold more than one active assignment.");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
