import { assignmentRepository, type AssignmentAuditEventRecord, type AssignmentRepository } from "@/features/assignments";
import { disputeRepository, type DisputeAuditEventRecord, type DisputeRepository } from "@/features/disputes";
import { createRuntimeId, getRuntimeTimestamp } from "@/lib/demo/deterministic";
import { createOnboardingRepository, type OnboardingRepository } from "@/features/onboarding/repository";
import { createPrismaOnboardingRepository } from "@/features/onboarding/prisma-repository";
import type {
  AuditEventRecord,
  FounderControlMutationResult,
  FounderOnboardingState,
  FounderPolicyRecord,
  StarterTaskRecord,
} from "@/features/onboarding/types";
import { payoutRepository, type PayoutAuditEventRecord, type PayoutRecord, type PayoutRepository } from "@/features/payouts";
import { submissionRepository, type SubmissionAuditEventRecord, type SubmissionRecord, type SubmissionRepository } from "@/features/submissions";
import {
  getWorkerSourcingAuditTrailFromFileStore,
  getWorkerSourcingSnapshot,
  getWorkerSourcingSnapshotFromFileStore,
  type WorkerSourcingAuditEventRecord,
  type WorkerSourcingSnapshot,
} from "@/features/workers";
import { applicationStatuses, taskStatuses, verificationStatuses, workerStatuses } from "@/domain/statuses";
import { createAuditEvent, type AuditActorType, type AuditSubjectType } from "@/lib/audit/audit-event";

type DashboardAuditSource = "onboarding" | "workers" | "assignments" | "submissions" | "payouts" | "disputes";

type SourceAuditEvent =
  | AuditEventRecord
  | WorkerSourcingAuditEventRecord
  | AssignmentAuditEventRecord
  | SubmissionAuditEventRecord
  | PayoutAuditEventRecord
  | DisputeAuditEventRecord;

export interface FounderAuditFilter {
  entityType?: AuditSubjectType | "all";
  eventType?: string | "all";
}

export interface FounderAuditRow {
  readonly id: string;
  readonly createdAt: string;
  readonly actorType: AuditActorType;
  readonly actorId: string;
  readonly entityType: AuditSubjectType;
  readonly entityId: string;
  readonly eventType: string;
  readonly source: DashboardAuditSource;
  readonly payload: Readonly<Record<string, unknown>>;
}

export interface FounderDashboardMetric {
  readonly key: string;
  readonly label: string;
  readonly count: number;
}

export interface FounderDashboardSnapshot {
  readonly company: {
    readonly id: string;
    readonly name: string;
    readonly startupGoal: string;
  };
  readonly goal: {
    readonly archived: boolean;
    readonly archivedAt: string | null;
    readonly planningStatusLabel: string;
    readonly planningStatusTone: "warning" | "success";
  };
  readonly controls: {
    readonly assignmentsPaused: boolean;
    readonly payoutsFrozen: boolean;
    readonly goalArchived: boolean;
  };
  readonly budget: {
    readonly dailyCapCents: number;
    readonly spentTodayCents: number;
    readonly remainingTodayCents: number;
    readonly burnPercent: number;
  };
  readonly counts: {
    readonly pendingPayouts: number;
    readonly openDisputes: number;
    readonly tasksByState: readonly FounderDashboardMetric[];
    readonly workerStatuses: readonly FounderDashboardMetric[];
    readonly applicationStatuses: readonly FounderDashboardMetric[];
    readonly verificationOutcomes: readonly FounderDashboardMetric[];
    readonly payoutStatuses: readonly FounderDashboardMetric[];
  };
  readonly backlog: readonly StarterTaskRecord[];
  readonly auditCenter: {
    readonly rows: readonly FounderAuditRow[];
    readonly totalRows: number;
    readonly availableEntityTypes: readonly AuditSubjectType[];
    readonly availableEventTypes: readonly string[];
    readonly activeFilters: {
      readonly entityType: AuditSubjectType | "all";
      readonly eventType: string | "all";
    };
  };
}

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

async function resolveDefaultWorkerAuditTrail(): Promise<WorkerSourcingAuditEventRecord[]> {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return getWorkerSourcingAuditTrailFromFileStore();
  }

  return [];
}

function clonePayload(payload: Record<string, unknown>) {
  return globalThis.structuredClone ? globalThis.structuredClone(payload) : JSON.parse(JSON.stringify(payload));
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.getOwnPropertyNames(value).forEach((property) => {
      const nested = (value as Record<string, unknown>)[property];

      if (nested && typeof nested === "object") {
        deepFreeze(nested);
      }
    });

    Object.freeze(value);
  }

  return value as Readonly<T>;
}

function freezeRow(row: FounderAuditRow) {
  return deepFreeze({
    ...row,
    payload: clonePayload(row.payload),
  });
}

function countItems<T extends string>(values: readonly T[], order: readonly T[]): FounderDashboardMetric[] {
  const counts = new Map<T, number>();

  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return order.map((value) => ({
    key: value,
    label: value.replace(/_/g, " "),
    count: counts.get(value) ?? 0,
  }));
}

function getCurrentGoalText(state: FounderOnboardingState) {
  return state.company?.businessGoal?.trim() || null;
}

function getCurrentGoalArchiveEvent(state: FounderOnboardingState) {
  const goal = getCurrentGoalText(state);

  if (!goal) {
    return null;
  }

  return [...state.auditEvents]
    .reverse()
    .find((event) => event.action === "goal_archived" && String(event.payload.startupGoal ?? "").trim() === goal) ?? null;
}

function isArchivedGoal(state: FounderOnboardingState, goal: string) {
  const normalized = goal.trim();

  return state.auditEvents.some(
    (event) => event.action === "goal_archived" && String(event.payload.startupGoal ?? "").trim() === normalized,
  );
}

function getLatestSubmissionByTask(submissions: SubmissionRecord[]) {
  const map = new Map<string, SubmissionRecord>();

  for (const submission of [...submissions].sort((left, right) => right.submittedAt.localeCompare(left.submittedAt))) {
    if (!map.has(submission.taskId)) {
      map.set(submission.taskId, submission);
    }
  }

  return map;
}

function getBudgetReferenceDay() {
  const overrideDay = process.env.BIGBOSS_DEMO_TODAY?.trim();

  if (overrideDay) {
    return overrideDay;
  }

  return new Date().toISOString().slice(0, 10);
}

function calculateBudget(founderPolicy: FounderPolicyRecord, payouts: PayoutRecord[]) {
  const today = getBudgetReferenceDay();
  const spentTodayCents = payouts
    .filter((entry) => entry.status === "created" && entry.createdAt.slice(0, 10) === today)
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const remainingTodayCents = Math.max(0, founderPolicy.dailyBudgetCapCents - spentTodayCents);

  return {
    dailyCapCents: founderPolicy.dailyBudgetCapCents,
    spentTodayCents,
    remainingTodayCents,
    burnPercent:
      founderPolicy.dailyBudgetCapCents === 0
        ? 0
        : Math.min(100, Math.round((spentTodayCents / founderPolicy.dailyBudgetCapCents) * 100)),
  };
}

function normalizeAuditRow(source: DashboardAuditSource, event: SourceAuditEvent): FounderAuditRow {
  return freezeRow({
    id: event.id,
    createdAt: event.createdAt,
    actorType: event.actorType,
    actorId: event.actorId,
    entityType: event.subjectType,
    entityId: event.subjectId,
    eventType: event.action,
    source,
    payload: { ...event.payload },
  });
}

function filterAuditRows(rows: readonly FounderAuditRow[], filter: Required<FounderAuditFilter>) {
  return rows.filter((row) => {
    const entityMatches = filter.entityType === "all" || row.entityType === filter.entityType;
    const eventMatches = filter.eventType === "all" || row.eventType === filter.eventType;

    return entityMatches && eventMatches;
  });
}

function createStoredAuditEvent(args: {
  companyId: string;
  subjectType: AuditSubjectType;
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): AuditEventRecord {
  const event = createAuditEvent({
    actor: {
      type: "founder",
      id: "founder_1",
    },
    subject: {
      type: args.subjectType,
      id: args.subjectId,
    },
    action: args.action,
    payload: args.payload,
    timestamp: args.createdAt,
  });

  return {
    id: createRuntimeId("audit", `${args.companyId}:${args.subjectType}:${args.subjectId}:${args.action}:${args.createdAt}`),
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

function requireConfiguredState(state: FounderOnboardingState) {
  if (!state.company || !state.founderPolicy) {
    throw new Error("Founder onboarding must be completed before the founder dashboard can load.");
  }

  if (!state.company.businessGoal?.trim()) {
    throw new Error("Founder goal is required before the founder dashboard can load.");
  }

  return {
    company: state.company,
    founderPolicy: state.founderPolicy,
  };
}

export function createFounderService({
  onboardingRepository,
  assignments = assignmentRepository,
  submissions = submissionRepository,
  payouts = payoutRepository,
  disputes = disputeRepository,
  workerSnapshotProvider,
  workerAuditProvider,
}: {
  onboardingRepository?: OnboardingRepository;
  assignments?: AssignmentRepository;
  submissions?: SubmissionRepository;
  payouts?: PayoutRepository;
  disputes?: DisputeRepository;
  workerSnapshotProvider?: () => Promise<WorkerSourcingSnapshot>;
  workerAuditProvider?: () => Promise<WorkerSourcingAuditEventRecord[]>;
} = {}) {
  function getOnboardingRepository() {
    return onboardingRepository ?? resolveDefaultOnboardingRepository();
  }

  function getWorkerSnapshotProvider() {
    return workerSnapshotProvider ?? resolveDefaultWorkerSnapshot;
  }

  function getWorkerAuditProvider() {
    return workerAuditProvider ?? resolveDefaultWorkerAuditTrail;
  }

  async function setAssignmentsPaused(paused: boolean): Promise<FounderControlMutationResult> {
    const currentOnboardingRepository = getOnboardingRepository();
    const state = await currentOnboardingRepository.readState();
    const { company, founderPolicy } = requireConfiguredState(state);

    if (founderPolicy.assignmentsPaused === paused) {
      return {
        state,
        changedAt: founderPolicy.updatedAt,
      };
    }

    const now = getRuntimeTimestamp();
    const persisted = await currentOnboardingRepository.writeState({
      ...state,
      founderPolicy: {
        ...founderPolicy,
        assignmentsPaused: paused,
        updatedAt: now,
      },
      auditEvents: [
        ...state.auditEvents,
        createStoredAuditEvent({
          companyId: company.id,
          subjectType: "founder_policy",
          subjectId: founderPolicy.id,
          action: paused ? "founder_pause_enabled" : "founder_pause_disabled",
          payload: {
            assignmentsPaused: paused,
          },
          createdAt: now,
        }),
      ],
    });

    return {
      state: persisted,
      changedAt: now,
    };
  }

  async function setPayoutsFrozen(frozen: boolean): Promise<FounderControlMutationResult> {
    const currentOnboardingRepository = getOnboardingRepository();
    const state = await currentOnboardingRepository.readState();
    const { company, founderPolicy } = requireConfiguredState(state);

    if (founderPolicy.payoutsFrozen === frozen) {
      return {
        state,
        changedAt: founderPolicy.updatedAt,
      };
    }

    const now = getRuntimeTimestamp();
    const persisted = await currentOnboardingRepository.writeState({
      ...state,
      founderPolicy: {
        ...founderPolicy,
        payoutsFrozen: frozen,
        updatedAt: now,
      },
      auditEvents: [
        ...state.auditEvents,
        createStoredAuditEvent({
          companyId: company.id,
          subjectType: "founder_policy",
          subjectId: founderPolicy.id,
          action: frozen ? "founder_payout_freeze_enabled" : "founder_payout_freeze_disabled",
          payload: {
            payoutsFrozen: frozen,
          },
          createdAt: now,
        }),
      ],
    });

    return {
      state: persisted,
      changedAt: now,
    };
  }

  async function getDashboardSnapshot(filter: FounderAuditFilter = {}): Promise<FounderDashboardSnapshot> {
    const currentOnboardingRepository = getOnboardingRepository();
    const [onboardingState, assignmentState, submissionState, payoutState, disputeState, workerSnapshot, workerAuditTrail] =
      await Promise.all([
        currentOnboardingRepository.readState(),
        assignments.readState(),
        submissions.readState(),
        payouts.readState(),
        disputes.readState(),
        getWorkerSnapshotProvider()(),
        getWorkerAuditProvider()(),
      ]);
    const { company, founderPolicy } = requireConfiguredState(onboardingState);
    const archiveEvent = getCurrentGoalArchiveEvent(onboardingState);
    const latestSubmissionByTask = getLatestSubmissionByTask(submissionState.submissions);
    const createdPayoutTaskIds = new Set(
      payoutState.payouts.filter((entry) => entry.status === "created").map((entry) => entry.taskId),
    );
    const pendingPayouts = [...latestSubmissionByTask.values()].filter(
      (submission) => submission.verificationStatus === "passed" && submission.payoutEligible && !createdPayoutTaskIds.has(submission.taskId),
    ).length;
    const allRows = [
      ...onboardingState.auditEvents.map((event) => normalizeAuditRow("onboarding", event)),
      ...workerAuditTrail.map((event) => normalizeAuditRow("workers", event)),
      ...assignmentState.auditEvents.map((event) => normalizeAuditRow("assignments", event)),
      ...submissionState.auditEvents.map((event) => normalizeAuditRow("submissions", event)),
      ...payoutState.auditEvents.map((event) => normalizeAuditRow("payouts", event)),
      ...disputeState.auditEvents.map((event) => normalizeAuditRow("disputes", event)),
    ].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    const normalizedFilter: Required<FounderAuditFilter> = {
      entityType: filter.entityType ?? "all",
      eventType: filter.eventType ?? "all",
    };
    const filteredRows = filterAuditRows(allRows, normalizedFilter);

    return deepFreeze({
      company: {
        id: company.id,
        name: company.name,
        startupGoal: company.businessGoal!,
      },
      goal: {
        archived: Boolean(archiveEvent),
        archivedAt: archiveEvent?.createdAt ?? null,
        planningStatusLabel: archiveEvent ? "Goal archived — planning ticks blocked" : "Goal active — planning ticks live",
        planningStatusTone: archiveEvent ? "warning" : "success",
      },
      controls: {
        assignmentsPaused: founderPolicy.assignmentsPaused,
        payoutsFrozen: founderPolicy.payoutsFrozen,
        goalArchived: Boolean(archiveEvent),
      },
      budget: calculateBudget(founderPolicy, payoutState.payouts),
      counts: {
        pendingPayouts,
        openDisputes: disputeState.disputes.filter((entry) => entry.status === "open" || entry.status === "under_review").length,
        tasksByState: countItems(
          onboardingState.tasks.map((task) => task.status),
          taskStatuses,
        ),
        workerStatuses: countItems(
          workerSnapshot.workers.map((worker) => worker.status),
          workerStatuses,
        ),
        applicationStatuses: countItems(
          workerSnapshot.applications.map((application) => application.status),
          applicationStatuses,
        ),
        verificationOutcomes: countItems(
          submissionState.submissions.map((submission) => submission.verificationStatus),
          verificationStatuses,
        ),
        payoutStatuses: countItems(
          payoutState.payouts.map((payout) => payout.status),
          ["created", "blocked"] as const,
        ),
      },
      backlog: [...onboardingState.tasks].sort(
        (left, right) => right.priority - left.priority || left.deadline.localeCompare(right.deadline),
      ),
      auditCenter: {
        rows: filteredRows,
        totalRows: allRows.length,
        availableEntityTypes: [...new Set(allRows.map((row) => row.entityType))].sort(),
        availableEventTypes: [...new Set(allRows.map((row) => row.eventType))].sort(),
        activeFilters: normalizedFilter,
      },
    });
  }

  async function archiveCurrentGoal(): Promise<FounderControlMutationResult> {
    const currentOnboardingRepository = getOnboardingRepository();
    const state = await currentOnboardingRepository.readState();
    const { company } = requireConfiguredState(state);
    const archivedGoal = company.businessGoal!.trim();
    const existingArchive = getCurrentGoalArchiveEvent(state);

    if (existingArchive) {
      return {
        state,
        changedAt: existingArchive.createdAt,
      };
    }

    const now = getRuntimeTimestamp();
    const persisted = await currentOnboardingRepository.writeState({
      ...state,
      company: {
        ...company,
        updatedAt: now,
      },
      auditEvents: [
        ...state.auditEvents,
        createStoredAuditEvent({
          companyId: company.id,
          subjectType: "company",
          subjectId: company.id,
          action: "goal_archived",
          payload: {
            startupGoal: archivedGoal,
          },
          createdAt: now,
        }),
      ],
    });

    return {
      state: persisted,
      changedAt: now,
    };
  }

  return {
    archiveCurrentGoal,
    getCurrentGoalArchiveEvent,
    getDashboardSnapshot,
    isArchivedGoal,
    setAssignmentsPaused,
    setPayoutsFrozen,
  };
}

export const founderService = createFounderService();
