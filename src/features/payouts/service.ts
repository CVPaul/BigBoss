import { createRuntimeId, getRuntimeTimestamp } from "@/lib/demo/deterministic";
import { assignmentRepository, type AssignmentRecord, type AssignmentRepository } from "@/features/assignments";
import { disputeRepository, type DisputeRecord, type DisputeRepository } from "@/features/disputes";
import { createOnboardingRepository, type OnboardingRepository } from "@/features/onboarding/repository";
import { createPrismaOnboardingRepository } from "@/features/onboarding/prisma-repository";
import type { StarterTaskRecord } from "@/features/onboarding/types";
import { submissionRepository, type SubmissionRecord, type SubmissionRepository } from "@/features/submissions";
import { getWorkerSourcingSnapshot, getWorkerSourcingSnapshotFromFileStore } from "@/features/workers";
import type { WorkerSourcingSnapshot } from "@/features/workers/types";
import { createAuditEvent } from "@/lib/audit/audit-event";

import { payoutRepository, type PayoutRepository } from "./file-store";
import type {
  CreatePayoutResult,
  PayoutAuditEventRecord,
  PayoutBlockedReason,
  PayoutBudgetSnapshot,
  PayoutRecord,
  PayoutState,
  SerializedPayout,
} from "./types";

function resolveDefaultOnboardingRepository(): OnboardingRepository {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return createOnboardingRepository(process.env.BIGBOSS_ONBOARDING_STATE_PATH);
  }

  return createPrismaOnboardingRepository();
}

async function resolveDefaultWorkerSnapshot(): Promise<WorkerSourcingSnapshot> {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return getWorkerSourcingSnapshotFromFileStore();
  }

  return getWorkerSourcingSnapshot();
}

function createStoredAuditEvent(args: {
  actorType: PayoutAuditEventRecord["actorType"];
  actorId: string;
  companyId: string;
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): PayoutAuditEventRecord {
  const event = createAuditEvent({
    actor: {
      type: args.actorType,
      id: args.actorId,
    },
    subject: {
      type: "payout",
      id: args.subjectId,
    },
    action: args.action,
    payload: args.payload,
    timestamp: args.createdAt,
  });

  return {
    id: createRuntimeId(
      "audit",
      `${args.companyId}:${args.actorType}:${args.actorId}:payout:${args.subjectId}:${args.action}:${args.createdAt}`,
    ),
    createdAt: event.timestamp,
    companyId: args.companyId,
    actorType: event.actor.type,
    actorId: event.actor.id,
    subjectType: event.subject.type,
    subjectId: event.subject.id,
    action: event.action,
    payload: { ...event.payload },
  };
}

function serializePayout(record: PayoutRecord): SerializedPayout {
  return {
    id: record.id,
    task_id: record.taskId,
    assignment_id: record.assignmentId,
    submission_id: record.submissionId,
    worker_id: record.workerId,
    amount_cents: record.amountCents,
    status: record.status,
    blocked_reason: record.blockedReason,
    verification_status: record.verificationStatus,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

function requireConfiguredState(repositoryState: Awaited<ReturnType<OnboardingRepository["readState"]>>) {
  if (!repositoryState.company || !repositoryState.founderPolicy) {
    throw new Error("Founder onboarding must be completed before payouts can run.");
  }

  return {
    company: repositoryState.company,
    founderPolicy: repositoryState.founderPolicy,
  };
}

function requireTask(tasks: StarterTaskRecord[], taskId: string) {
  const task = tasks.find((entry) => entry.id === taskId);

  if (!task) {
    throw new Error("Task not found.");
  }

  return task;
}

function sortNewestFirst<T extends { submittedAt: string }>(items: T[]) {
  return [...items].sort((left, right) => right.submittedAt.localeCompare(left.submittedAt));
}

function getOpenDispute(disputes: DisputeRecord[], taskId: string) {
  return disputes.find((entry) => entry.taskId === taskId && (entry.status === "open" || entry.status === "under_review")) ?? null;
}

function getLatestSubmissionForTask(submissions: SubmissionRecord[], taskId: string) {
  return sortNewestFirst(submissions.filter((entry) => entry.taskId === taskId))[0] ?? null;
}

function getAssignmentForSubmission(assignments: AssignmentRecord[], submission: SubmissionRecord | null) {
  if (!submission) {
    return null;
  }

  return assignments.find((entry) => entry.id === submission.assignmentId) ?? null;
}

function getWorker(snapshot: WorkerSourcingSnapshot, workerId: string | null) {
  if (!workerId) {
    return null;
  }

  return snapshot.workers.find((entry) => entry.id === workerId) ?? null;
}

function calculateBudgetSnapshot(args: {
  payouts: PayoutRecord[];
  dailyBudgetCapCents: number;
  forDate: string;
}): PayoutBudgetSnapshot {
  const spentTodayCents = args.payouts
    .filter((entry) => entry.status === "created" && entry.createdAt.slice(0, 10) === args.forDate)
    .reduce((sum, entry) => sum + entry.amountCents, 0);

  return {
    daily_budget_cap_cents: args.dailyBudgetCapCents,
    spent_today_cents: spentTodayCents,
    remaining_daily_budget_cents: Math.max(0, args.dailyBudgetCapCents - spentTodayCents),
  };
}

function buildPayoutRecord(args: {
  companyId: string;
  taskId: string;
  assignmentId: string | null;
  submissionId: string | null;
  workerId: string | null;
  amountCents: number;
  status: PayoutRecord["status"];
  blockedReason: PayoutBlockedReason | null;
  verificationStatus: PayoutRecord["verificationStatus"];
  timestamp: string;
}): PayoutRecord {
  return {
    id: createRuntimeId("payout", `${args.taskId}:${args.status}:${args.timestamp}`),
    companyId: args.companyId,
    taskId: args.taskId,
    assignmentId: args.assignmentId,
    submissionId: args.submissionId,
    workerId: args.workerId,
    amountCents: args.amountCents,
    status: args.status,
    blockedReason: args.blockedReason,
    verificationStatus: args.verificationStatus,
    createdAt: args.timestamp,
    updatedAt: args.timestamp,
  };
}

export function createPayoutService({
  repository = payoutRepository,
  disputes = disputeRepository,
  assignments = assignmentRepository,
  submissions = submissionRepository,
  onboardingRepository,
  workerSnapshotProvider,
}: {
  repository?: PayoutRepository;
  disputes?: DisputeRepository;
  assignments?: AssignmentRepository;
  submissions?: SubmissionRepository;
  onboardingRepository?: OnboardingRepository;
  workerSnapshotProvider?: () => Promise<WorkerSourcingSnapshot>;
} = {}) {
  function getOnboardingRepository() {
    return onboardingRepository ?? resolveDefaultOnboardingRepository();
  }

  function getWorkerSnapshotProvider() {
    return workerSnapshotProvider ?? resolveDefaultWorkerSnapshot;
  }

  async function createPayout(input: { taskId: string; amountCents?: number; now?: Date }): Promise<CreatePayoutResult> {
    const currentOnboardingRepository = getOnboardingRepository();
    const [payoutState, disputeState, assignmentState, submissionState, onboardingState, workerSnapshot] = await Promise.all([
      repository.readState(),
      disputes.readState(),
      assignments.readState(),
      submissions.readState(),
      currentOnboardingRepository.readState(),
      getWorkerSnapshotProvider()(),
    ]);
    const { company, founderPolicy } = requireConfiguredState(onboardingState);
    const task = requireTask(onboardingState.tasks, input.taskId);
    const latestSubmission = getLatestSubmissionForTask(submissionState.submissions, task.id);
    const assignment = getAssignmentForSubmission(assignmentState.assignments, latestSubmission);
    const worker = getWorker(workerSnapshot, assignment?.workerId ?? null);
    const timestamp = getRuntimeTimestamp(input.now);
    const requestedAmount = input.amountCents ?? task.budgetCapCents;
    const budget = calculateBudgetSnapshot({
      payouts: payoutState.payouts,
      dailyBudgetCapCents: founderPolicy.dailyBudgetCapCents,
      forDate: timestamp.slice(0, 10),
    });

    const createBlockedResult = async (reason: PayoutBlockedReason) => {
      const payout = buildPayoutRecord({
        companyId: company.id,
        taskId: task.id,
        assignmentId: assignment?.id ?? null,
        submissionId: latestSubmission?.id ?? null,
        workerId: assignment?.workerId ?? null,
        amountCents: requestedAmount,
        status: "blocked",
        blockedReason: reason,
        verificationStatus: latestSubmission?.verificationStatus ?? null,
        timestamp,
      });
      const nextState: PayoutState = {
        ...payoutState,
        payouts: [...payoutState.payouts, payout],
        auditEvents: [
          ...payoutState.auditEvents,
          createStoredAuditEvent({
            actorType: "system",
            actorId: "bigboss",
            companyId: company.id,
            subjectId: payout.id,
            action: reason,
            payload: {
              taskId: task.id,
              assignmentId: assignment?.id ?? null,
              submissionId: latestSubmission?.id ?? null,
              workerId: assignment?.workerId ?? null,
              amountCents: requestedAmount,
              taskStatus: task.status,
              verificationStatus: latestSubmission?.verificationStatus ?? null,
            },
            createdAt: timestamp,
          }),
        ],
      };

      await repository.writeState(nextState);

      return {
        payout: serializePayout(payout),
        budget,
      } satisfies CreatePayoutResult;
    };

    if (founderPolicy.assignmentsPaused || founderPolicy.payoutsFrozen) {
      return createBlockedResult("payout_blocked_paused");
    }

    if (task.status === "disputed" || getOpenDispute(disputeState.disputes, task.id)) {
      return createBlockedResult("payout_blocked_dispute");
    }

    if (payoutState.payouts.some((entry) => entry.taskId === task.id && entry.status === "created")) {
      return createBlockedResult("payout_blocked_existing_payout");
    }

    if (!worker?.stripeAccountId) {
      return createBlockedResult("payout_blocked_worker_not_ready");
    }

    if (latestSubmission?.verificationStatus !== "passed" || !latestSubmission.payoutEligible) {
      return createBlockedResult("payout_blocked_verification");
    }

    if (requestedAmount > task.budgetCapCents || requestedAmount > founderPolicy.maxPayoutPerTaskCents) {
      return createBlockedResult("payout_blocked_budget_cap");
    }

    if (requestedAmount > budget.remaining_daily_budget_cents) {
      return createBlockedResult("payout_blocked_daily_budget");
    }

    const payout = buildPayoutRecord({
      companyId: company.id,
      taskId: task.id,
      assignmentId: assignment?.id ?? null,
      submissionId: latestSubmission.id,
      workerId: latestSubmission.workerId,
      amountCents: requestedAmount,
      status: "created",
      blockedReason: null,
      verificationStatus: latestSubmission.verificationStatus,
      timestamp,
    });
    const nextState: PayoutState = {
      ...payoutState,
      payouts: [...payoutState.payouts, payout],
      auditEvents: [
        ...payoutState.auditEvents,
        createStoredAuditEvent({
          actorType: "system",
          actorId: "bigboss",
          companyId: company.id,
          subjectId: payout.id,
          action: "payout_created",
          payload: {
            taskId: task.id,
            assignmentId: assignment?.id ?? null,
            submissionId: latestSubmission.id,
            workerId: latestSubmission.workerId,
            amountCents: requestedAmount,
            remainingDailyBudgetCents: budget.remaining_daily_budget_cents - requestedAmount,
          },
          createdAt: timestamp,
        }),
      ],
    };
    const nextOnboardingState = {
      ...onboardingState,
      tasks: onboardingState.tasks.map((entry) =>
        entry.id === task.id
          ? {
              ...entry,
              status: "paid" as const,
              updatedAt: timestamp,
            }
          : entry,
      ),
      auditEvents: [
        ...onboardingState.auditEvents,
        createStoredAuditEvent({
          actorType: "system",
          actorId: "bigboss",
          companyId: company.id,
          subjectId: payout.id,
          action: "payout_created",
          payload: {
            taskId: task.id,
            amountCents: requestedAmount,
          },
          createdAt: timestamp,
        }),
      ],
    };

    await Promise.all([repository.writeState(nextState), currentOnboardingRepository.writeState(nextOnboardingState)]);

    return {
      payout: serializePayout(payout),
      budget: {
        ...budget,
        remaining_daily_budget_cents: budget.remaining_daily_budget_cents - requestedAmount,
      },
    };
  }

  async function getState() {
    return repository.readState();
  }

  async function reset() {
    return repository.reset();
  }

  return {
    createPayout,
    getState,
    reset,
  };
}

export const payoutService = createPayoutService();
