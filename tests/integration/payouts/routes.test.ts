import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createAssignmentRepository, createAssignmentService } from "@/features/assignments";
import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createSubmissionRepository, createSubmissionService } from "@/features/submissions";

vi.mock("next/server", () => ({
  NextResponse: {
    json(body: unknown, init?: { status?: number }) {
      return {
        status: init?.status ?? 200,
        async json() {
          return body;
        },
      };
    },
  },
}));

async function importRoutes() {
  if (!("Request" in globalThis)) {
    class RequestShim {
      private readonly body: string | null;

      constructor(_input: string, init?: { body?: string }) {
        this.body = init?.body ?? null;
      }

      async json() {
        return this.body ? JSON.parse(this.body) : null;
      }
    }

    (globalThis as any).Request = RequestShim;
  }

  const [{ POST: createPayoutRoute }, { POST: createDisputeRoute }, { PATCH: resolveDisputeRoute }] = await Promise.all([
    import("../../../app/api/payouts/route"),
    import("../../../app/api/payouts/disputes/route"),
    import("../../../app/api/payouts/disputes/[disputeId]/route"),
  ]);

  return {
    createPayoutRoute,
    createDisputeRoute,
    resolveDisputeRoute,
  };
}

describe("payout routes integration", () => {
  async function createScopedEnvironment() {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-payout-routes-"));
    const onboardingPath = path.join(directory, "onboarding.json");
    const payoutPath = path.join(directory, "payouts.json");
    const disputePath = path.join(directory, "disputes.json");
    const workerPath = path.join(directory, "workers.json");

    process.env.BIGBOSS_TEST_MODE = "1";
    process.env.BIGBOSS_ONBOARDING_STATE_PATH = onboardingPath;
    process.env.BIGBOSS_PAYOUT_STATE_PATH = payoutPath;
    process.env.BIGBOSS_DISPUTE_STATE_PATH = disputePath;
    process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH = workerPath;

    vi.resetModules();

    const [routes, payoutsModule, disputesModule] = await Promise.all([
      importRoutes(),
      import("@/features/payouts"),
      import("@/features/disputes"),
    ]);

    const { resetPayoutFileStore } = payoutsModule;
    const { resetDisputeFileStore } = disputesModule;
    const onboardingRepository = createOnboardingRepository(onboardingPath);
    const assignmentRepository = createAssignmentRepository();
    const submissionRepository = createSubmissionRepository();
    const onboardingService = createOnboardingService(onboardingRepository);
    const assignmentService = createAssignmentService({
      repository: assignmentRepository,
      onboardingRepository,
      workerSnapshotProvider: async () => ({
        companyId: "company_1",
        workers: [
          {
            id: "worker_failed",
            lane: "pre_vetted",
            status: "approved_pool",
            displayName: "Morgan Writer",
            email: "morgan@example.com",
             skillTags: ["content_writing", "seo"],
             sampleUrls: ["https://example.com/morgan"],
              rateCents: 4500,
              availability: "20h/week",
              stripeAccountId: "acct_worker_failed",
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

    await Promise.all([
      onboardingService.reset(),
      assignmentRepository.reset(),
      submissionRepository.reset(),
      resetPayoutFileStore(),
      resetDisputeFileStore(),
    ]);

    await writeFile(
      workerPath,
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
              id: "worker_failed",
              lane: "pre_vetted",
              status: "approved_pool",
              displayName: "Morgan Writer",
              email: "morgan@example.com",
               skillTags: ["content_writing", "seo"],
               sampleUrls: ["https://example.com/morgan"],
               rateCents: 4500,
               availability: "20h/week",
               stripeAccountId: "acct_worker_failed",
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

    return {
      directory,
      onboardingService,
      assignmentService,
      submissionService,
      routes,
      async cleanup() {
        await Promise.all([
          onboardingService.reset(),
          assignmentRepository.reset(),
          submissionRepository.reset(),
          resetPayoutFileStore(),
          resetDisputeFileStore(),
        ]);
        delete process.env.BIGBOSS_TEST_MODE;
        delete process.env.BIGBOSS_ONBOARDING_STATE_PATH;
        delete process.env.BIGBOSS_PAYOUT_STATE_PATH;
        delete process.env.BIGBOSS_DISPUTE_STATE_PATH;
        delete process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH;
        await rm(directory, { recursive: true, force: true });
      },
    };
  }

  it("returns created payout for passed work", async () => {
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
        workerId: "worker_failed",
        now: new Date("2026-03-02T10:00:00.000Z"),
      });

      await scoped.assignmentService.respondToAssignment({
        assignmentId: proposal.assignment.id,
        workerId: "worker_failed",
        decision: "accept",
        now: new Date("2026-03-02T12:00:00.000Z"),
      });
      await scoped.submissionService.submitArtifact({
        assignmentId: proposal.assignment.id,
        workerId: "worker_failed",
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

      const response = await scoped.routes.createPayoutRoute(
        new Request("http://localhost/api/payouts", {
          method: "POST",
          body: JSON.stringify({ taskId: task.id }),
          headers: { "content-type": "application/json" },
        }),
      );
      const payload = await response.json();

      expect(response.status).toBe(201);
      expect(payload.payout.status).toBe("created");
      expect(payload.payout.blocked_reason).toBeNull();
    } finally {
      await scoped.cleanup();
    }
  });

  it("freezes disputed work, blocks payout, and blocks new assignment until resolved", async () => {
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
      const secondTask = onboardingState.tasks[1]!;
      const proposal = await scoped.assignmentService.createAssignmentProposal({
        taskId: task.id,
        workerId: "worker_failed",
        now: new Date("2026-03-02T10:00:00.000Z"),
      });

      await scoped.assignmentService.respondToAssignment({
        assignmentId: proposal.assignment.id,
        workerId: "worker_failed",
        decision: "accept",
        now: new Date("2026-03-02T12:00:00.000Z"),
      });
      const failedSubmission = await scoped.submissionService.submitArtifact({
        assignmentId: proposal.assignment.id,
        workerId: "worker_failed",
        artifactType: "markdown",
        markdown: "# Overview\n\nshort draft that misses the rules",
        now: new Date("2026-03-03T09:00:00.000Z"),
      });

      const disputeResponse = await scoped.routes.createDisputeRoute(
        new Request("http://localhost/api/payouts/disputes", {
          method: "POST",
          body: JSON.stringify({
            assignmentId: proposal.assignment.id,
            workerId: "worker_failed",
            submissionId: failedSubmission.submission.id,
            reason: "Please review this failure.",
          }),
          headers: { "content-type": "application/json" },
        }),
      );
      const disputePayload = await disputeResponse.json();

      expect(disputeResponse.status).toBe(201);
      expect(disputePayload.dispute.status).toBe("open");

      const payoutResponse = await scoped.routes.createPayoutRoute(
        new Request("http://localhost/api/payouts", {
          method: "POST",
          body: JSON.stringify({ taskId: task.id }),
          headers: { "content-type": "application/json" },
        }),
      );
      const payoutPayload = await payoutResponse.json();

      expect(payoutResponse.status).toBe(409);
      expect(payoutPayload.payout.blocked_reason).toBe("payout_blocked_dispute");

      await expect(
        scoped.assignmentService.createAssignmentProposal({
          taskId: task.id,
          workerId: "worker_failed",
          now: new Date("2026-03-03T11:00:00.000Z"),
        }),
      ).rejects.toThrow("Task is frozen by an open dispute.");

      const resolveResponse = await scoped.routes.resolveDisputeRoute(
        new Request(`http://localhost/api/payouts/disputes/${disputePayload.dispute.id}`, {
          method: "PATCH",
          body: JSON.stringify({ outcome: "reject", resolutionNotes: "Verification stands." }),
          headers: { "content-type": "application/json" },
        }),
        { params: { disputeId: disputePayload.dispute.id } },
      );
      const resolvePayload = await resolveResponse.json();

      expect(resolveResponse.status).toBe(200);
      expect(resolvePayload.dispute.status).toBe("resolved_rejected");

      await expect(
        scoped.assignmentService.createAssignmentProposal({
          taskId: secondTask.id,
          workerId: "worker_failed",
          now: new Date("2026-03-03T12:00:00.000Z"),
        }),
      ).resolves.toMatchObject({
        assignment: expect.objectContaining({ task_id: secondTask.id }),
      });
    } finally {
      await scoped.cleanup();
    }
  });
});
