import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createAssignmentRepository, createAssignmentService } from "@/features/assignments";
import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createPayoutRepository, createPayoutService } from "@/features/payouts";
import { createSubmissionRepository, createSubmissionService } from "@/features/submissions";
import { resetWorkerSourcingFileStore } from "@/features/workers";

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
      constructor(public readonly url: string) {}
    }

    (globalThis as any).Request = RequestShim;
  }

  const { GET: getAuditRoute } = await import("../../../app/api/audit/route");

  return { getAuditRoute };
}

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

describe("audit route integration", () => {
  async function createScopedEnvironment() {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-audit-route-"));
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

    const routes = await importRoutes();
    const onboardingRepository = createOnboardingRepository(onboardingPath);
    const assignmentRepository = createAssignmentRepository();
    const submissionRepository = createSubmissionRepository();
    const payoutRepository = createPayoutRepository(payoutPath);
    const onboardingService = createOnboardingService(onboardingRepository);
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
    const payoutService = createPayoutService({
      repository: payoutRepository,
      assignments: assignmentRepository,
      submissions: submissionRepository,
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

    await Promise.all([
      onboardingService.reset(),
      assignmentRepository.reset(),
      submissionRepository.reset(),
      payoutRepository.reset(),
      resetWorkerSourcingFileStore(),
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
          auditEvents: [
            {
              id: "worker_audit_1",
              createdAt: "2026-03-01T11:00:00.000Z",
              actorType: "founder",
              actorId: "founder_1",
              subjectType: "worker",
              subjectId: "worker_ready",
              action: "worker_profile_created",
              payload: {
                lane: "pre_vetted",
                status: "approved_pool",
              },
            },
          ],
        },
        null,
        2,
      ),
      "utf8",
    );

    return {
      assignmentService,
      directory,
      onboardingService,
      payoutService,
      routes,
      submissionService,
      async cleanup() {
        await Promise.all([
          onboardingService.reset(),
          assignmentRepository.reset(),
          submissionRepository.reset(),
          payoutRepository.reset(),
          resetWorkerSourcingFileStore(),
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

  it("returns aggregated audit rows and applies founder filter vocabulary", async () => {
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
      const payoutResult = await scoped.payoutService.createPayout({
        taskId: task.id,
        now: new Date("2026-03-03T10:00:00.000Z"),
      });

      const allResponse = await scoped.routes.getAuditRoute(new Request("http://localhost/api/audit?entity=all&event=all"));
      const allPayload = await allResponse.json();
      const eventTypes = Array.from(new Set(allPayload.rows.map((row: { eventType: string }) => row.eventType))).sort();
      const payoutEventType = payoutResult.payout.status === "created" ? "payout_created" : payoutResult.payout.blocked_reason;
      const requiredEventTypes = [
        "company_created",
        "goal_created",
        "task_created",
        "worker_selected",
        "task_assigned",
        "verification_completed",
        payoutEventType,
      ];
      const chainRows = requiredEventTypes.map((eventType) => {
        const row = allPayload.rows.find((entry: { eventType: string }) => entry.eventType === eventType);

        expect(row, `expected audit row for ${eventType}`).toBeDefined();

        return row;
      });

      expect(allResponse.status).toBe(200);
      expect(allPayload.activeFilters).toEqual({ entityType: "all", eventType: "all" });
      expect(allPayload.totalRows).toBe(allPayload.rows.length);
      expect(eventTypes).toEqual(expect.arrayContaining(requiredEventTypes));
      expect(
        allPayload.rows.some(
          (row: { source: string; eventType: string; entityType: string }) =>
            row.source === "workers" && row.eventType === "worker_profile_created" && row.entityType === "worker",
        ),
      ).toBe(true);
      expect(
        allPayload.rows.some(
          (row: { source: string; eventType: string; entityType: string }) =>
            row.source === "assignments" && row.eventType === "task_accepted" && row.entityType === "assignment",
        ),
      ).toBe(true);
      expect(
        allPayload.rows.some(
          (row: { eventType: string; entityType: string }) =>
            row.eventType === "verification_completed" && row.entityType === "verification",
        ),
      ).toBe(true);
      expect(
        allPayload.rows.some(
          (row: { eventType: string; source: string }) => row.eventType === payoutEventType && row.source === "payouts",
        ),
      ).toBe(true);
      expect(
        allPayload.rows.some(
          (row: { source: string; eventType: string; entityType: string }) =>
            row.source === "onboarding" &&
            row.eventType === "founder_payout_freeze_enabled" &&
            row.entityType === "founder_policy",
        ),
      ).toBe(true);
      expect(allPayload.availableEntityTypes).toContain("verification");
      expect(allPayload.availableEventTypes).toContain("verification_completed");
      expect(allPayload.availableEventTypes).toContain(payoutEventType);

      const filteredResponse = await scoped.routes.getAuditRoute(
        new Request("http://localhost/api/audit?entity=verification&event=verification_completed"),
      );
      const filteredPayload = await filteredResponse.json();

      expect(filteredResponse.status).toBe(200);
      expect(filteredPayload.activeFilters).toEqual({ entityType: "verification", eventType: "verification_completed" });
      expect(filteredPayload.rows.length).toBeGreaterThan(0);
      expect(filteredPayload.rows.every((row: { entityType: string }) => row.entityType === "verification")).toBe(true);
      expect(filteredPayload.rows.every((row: { eventType: string }) => row.eventType === "verification_completed")).toBe(true);
      expect(
        filteredPayload.rows.some(
          (row: { source: string; actorType: string; payload: { payoutEligible?: boolean } }) =>
            row.source === "submissions" && row.actorType === "system" && row.payload.payoutEligible === true,
        ),
      ).toBe(true);

      const invalidResponse = await scoped.routes.getAuditRoute(new Request("http://localhost/api/audit?entity=nope"));

      expect(invalidResponse.status).toBe(400);
      await expect(invalidResponse.json()).resolves.toEqual({ error: "validation_failed" });

      if (process.env.BIGBOSS_WRITE_AUDIT_EVIDENCE_PATH) {
        const evidencePath = path.resolve(process.env.BIGBOSS_WRITE_AUDIT_EVIDENCE_PATH);
        await mkdir(path.dirname(evidencePath), { recursive: true });
        await writeFile(
          evidencePath,
          `${JSON.stringify(
            {
              status: allResponse.status,
              request: {
                entity: "all",
                event: "all",
              },
              chainCoverage: {
                requiredEventTypes,
                presentEventTypes: eventTypes,
                payoutEventType,
                missingEventTypes: requiredEventTypes.filter((eventType) => !eventTypes.includes(eventType)),
                matchedRows: chainRows,
              },
              response: {
                totalRows: allPayload.totalRows,
                activeFilters: allPayload.activeFilters,
                availableEntityTypes: allPayload.availableEntityTypes,
                availableEventTypes: allPayload.availableEventTypes,
              },
              verificationFilter: {
                status: filteredResponse.status,
                request: {
                  entity: "verification",
                  event: "verification_completed",
                },
                response: filteredPayload,
              },
            },
            null,
            2,
          )}\n`,
          "utf8",
        );
      }
    } finally {
      await scoped.cleanup();
    }
  });
});
