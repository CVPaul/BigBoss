import { createRuntimeId, getRuntimeTimestamp } from "@/lib/demo/deterministic";
import { canWorkerReceiveTasks, getWorkerSourcingSnapshot, getWorkerSourcingSnapshotFromFileStore } from "@/features/workers";
import { createOnboardingRepository, type OnboardingRepository } from "@/features/onboarding/repository";
import { createPrismaOnboardingRepository } from "@/features/onboarding/prisma-repository";
import type { StarterTaskRecord } from "@/features/onboarding/types";
import { createAuditEvent } from "@/lib/audit/audit-event";
import type { WorkerDirectoryEntry, WorkerSourcingSnapshot } from "@/features/workers/types";

import { assignmentRepository, createAssignmentRepository, type AssignmentRepository } from "./file-store";
import type {
  AssignableWorkerCandidate,
  AssignmentAuditEventRecord,
  AssignmentDecision,
  AssignmentRecord,
  AssignmentState,
  SerializedAssignment,
  WorkerInboxView,
} from "./types";

const OPEN_INBOX_STATUSES = new Set<AssignmentRecord["status"]>(["proposed", "accepted"]);

function createId(prefix: string) {
  return createRuntimeId(prefix);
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

function createStoredAuditEvent(args: {
  actorType: AssignmentAuditEventRecord["actorType"];
  actorId: string;
  companyId: string;
  subjectType: AssignmentAuditEventRecord["subjectType"];
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): AssignmentAuditEventRecord {
  const event = createAuditEvent({
    actor: {
      type: args.actorType,
      id: args.actorId,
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
    id: createRuntimeId(
      "audit",
      `${args.companyId}:${args.actorType}:${args.actorId}:${args.subjectType}:${args.subjectId}:${args.action}:${args.createdAt}`,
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

function serializeAssignment(assignment: AssignmentRecord): SerializedAssignment {
  return {
    id: assignment.id,
    task_id: assignment.taskId,
    task_title: assignment.taskTitle,
    worker_id: assignment.workerId,
    worker_display_name: assignment.workerDisplayName,
    worker_lane: assignment.workerLane,
    worker_status: assignment.workerStatus,
    why_now: assignment.whyNow,
    deadline: assignment.deadline,
    budget_cap: assignment.budgetCapCents,
    priority: assignment.priority,
    acceptance_checklist: [...assignment.acceptanceChecklist],
    status: assignment.status,
    task_status: assignment.taskStatus,
    payout_eligible: assignment.payoutEligible,
    proposed_at: assignment.proposedAt,
    responded_at: assignment.respondedAt,
  };
}

function sortAssignmentsNewestFirst(assignments: AssignmentRecord[]) {
  return [...assignments].sort((left, right) => right.proposedAt.localeCompare(left.proposedAt));
}

function getAssignableWorkers(snapshot: WorkerSourcingSnapshot): AssignableWorkerCandidate[] {
  return snapshot.workers
    .filter((worker) => worker.status === "approved_pool")
    .map((worker) => ({
      id: worker.id,
      lane: worker.lane,
      status: worker.status,
      displayName: worker.displayName,
      email: worker.email,
    }));
}

function requireConfiguredState(repositoryState: Awaited<ReturnType<OnboardingRepository["readState"]>>) {
  if (!repositoryState.company || !repositoryState.founderPolicy) {
    throw new Error("Founder onboarding must be completed before assignments can run.");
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

function requireWorker(snapshot: WorkerSourcingSnapshot, workerId: string) {
  const worker = snapshot.workers.find((entry) => entry.id === workerId);

  if (!worker) {
    throw new Error("Worker not found.");
  }

  return worker;
}

function hasActiveTaskAssignment(assignments: AssignmentRecord[], taskId: string) {
  return assignments.some(
    (assignment) => assignment.taskId === taskId && assignment.taskStatus === "assigned" && assignment.status !== "declined",
  );
}

function hasActiveWorkerAssignment(assignments: AssignmentRecord[], worker: WorkerDirectoryEntry) {
  if (worker.lane !== "public_applicant") {
    return false;
  }

  return assignments.some(
    (assignment) =>
      assignment.workerId === worker.id && assignment.taskStatus === "assigned" && assignment.status !== "declined",
  );
}

function toWorkerInboxView(args: {
  companyName: string | null;
  worker: WorkerDirectoryEntry | null;
  assignments: AssignmentRecord[];
}): WorkerInboxView {
  const currentAssignment =
    sortAssignmentsNewestFirst(args.assignments).find((assignment) => OPEN_INBOX_STATUSES.has(assignment.status)) ?? null;

  if (!args.worker) {
    return {
      companyName: args.companyName,
      approvalRequired: false,
      inboxState: "worker_not_found",
      worker: null,
      currentAssignment: null,
    };
  }

  if (!canWorkerReceiveTasks(args.worker.status)) {
    return {
      companyName: args.companyName,
      approvalRequired: true,
      inboxState: "approval_required",
      worker: {
        id: args.worker.id,
        displayName: args.worker.displayName,
        lane: args.worker.lane,
        status: args.worker.status,
      },
      currentAssignment: null,
    };
  }

  return {
    companyName: args.companyName,
    approvalRequired: false,
    inboxState: currentAssignment ? (currentAssignment.status === "accepted" ? "accepted" : "pending_response") : "empty",
    worker: {
      id: args.worker.id,
      displayName: args.worker.displayName,
      lane: args.worker.lane,
      status: args.worker.status,
    },
    currentAssignment: currentAssignment
      ? {
          id: currentAssignment.id,
          assignedAt: currentAssignment.proposedAt,
          status: currentAssignment.status,
          task_payload: {
            title: currentAssignment.taskTitle,
            why_now: currentAssignment.whyNow,
            expected_artifact_type: currentAssignment.expectedArtifactType,
            deadline: currentAssignment.deadline,
            budget_cap: currentAssignment.budgetCapCents,
            priority: currentAssignment.priority,
            acceptance_checklist: [...currentAssignment.acceptanceChecklist],
          },
        }
      : null,
  };
}

export function createAssignmentService({
  repository = assignmentRepository,
  onboardingRepository = resolveDefaultOnboardingRepository(),
  workerSnapshotProvider = resolveDefaultWorkerSnapshot,
}: {
  repository?: AssignmentRepository;
  onboardingRepository?: OnboardingRepository;
  workerSnapshotProvider?: () => Promise<WorkerSourcingSnapshot>;
} = {}) {
  async function listAssignableWorkers() {
    return getAssignableWorkers(await workerSnapshotProvider());
  }

  async function createAssignmentProposal(input: { taskId: string; workerId: string; now?: Date }) {
    const [assignmentState, onboardingState, workerSnapshot] = await Promise.all([
      repository.readState(),
      onboardingRepository.readState(),
      workerSnapshotProvider(),
    ]);
    const { company, founderPolicy } = requireConfiguredState(onboardingState);

    if (founderPolicy.assignmentsPaused) {
      throw new Error("Assignments are paused by founder policy.");
    }

    const task = requireTask(onboardingState.tasks, input.taskId);
    const worker = requireWorker(workerSnapshot, input.workerId);

    if (task.status === "disputed") {
      throw new Error("Task is frozen by an open dispute.");
    }

    if (worker.status !== "approved_pool") {
      throw new Error("Only approved_pool workers can receive assignment proposals.");
    }

    if (hasActiveTaskAssignment(assignmentState.assignments, task.id)) {
      throw new Error("Task already has an active assignment.");
    }

    if (hasActiveWorkerAssignment(assignmentState.assignments, worker)) {
      throw new Error("Public applicant workers cannot hold more than one active assignment.");
    }

    const timestamp = getRuntimeTimestamp(input.now);
    const assignment: AssignmentRecord = {
      id: createRuntimeId("assignment", `${task.id}:${worker.id}`),
      companyId: company.id,
      taskId: task.id,
      taskTitle: task.title,
      expectedArtifactType: task.expectedArtifactType,
      workerId: worker.id,
      workerDisplayName: worker.displayName,
      workerLane: worker.lane,
      workerStatus: worker.status,
      whyNow: task.whyNow,
      deadline: task.deadline,
      budgetCapCents: task.budgetCapCents,
      priority: task.priority,
      acceptanceChecklist: [...task.acceptanceChecklist],
      status: "proposed",
      taskStatus: "assigned",
      payoutEligible: false,
      proposedAt: timestamp,
      respondedAt: null,
    };
    const nextState: AssignmentState = {
      ...assignmentState,
      assignments: [...assignmentState.assignments, assignment],
      auditEvents: [
        ...assignmentState.auditEvents,
        createStoredAuditEvent({
          actorType: "system",
          actorId: "bigboss",
          companyId: company.id,
          subjectType: "worker",
          subjectId: worker.id,
          action: "worker_selected",
          payload: {
            taskId: task.id,
            workerId: worker.id,
            workerStatus: worker.status,
            workerLane: worker.lane,
          },
          createdAt: timestamp,
        }),
        createStoredAuditEvent({
          actorType: "system",
          actorId: "bigboss",
          companyId: company.id,
          subjectType: "assignment",
          subjectId: assignment.id,
          action: "task_assignment_proposed",
          payload: {
            taskId: task.id,
            workerId: worker.id,
            whyNow: task.whyNow,
            deadline: task.deadline,
            budgetCapCents: task.budgetCapCents,
            acceptanceChecklist: [...task.acceptanceChecklist],
          },
          createdAt: timestamp,
        }),
        createStoredAuditEvent({
          actorType: "system",
          actorId: "bigboss",
          companyId: company.id,
          subjectType: "assignment",
          subjectId: assignment.id,
          action: "task_assigned",
          payload: {
            taskId: task.id,
            workerId: worker.id,
            assignmentStatus: assignment.status,
            taskStatus: assignment.taskStatus,
          },
          createdAt: timestamp,
        }),
      ],
    };

    await repository.writeState(nextState);

    return {
      assignment: serializeAssignment(assignment),
    };
  }

  async function respondToAssignment(input: {
    assignmentId: string;
    workerId?: string;
    decision: AssignmentDecision;
    now?: Date;
  }) {
    const [assignmentState, onboardingState] = await Promise.all([repository.readState(), onboardingRepository.readState()]);
    const { company } = requireConfiguredState(onboardingState);
    const existingAssignment = assignmentState.assignments.find((entry) => entry.id === input.assignmentId);

    if (!existingAssignment) {
      throw new Error("Assignment not found.");
    }

    if (existingAssignment.status !== "proposed") {
      throw new Error("Only proposed assignments can be accepted or declined.");
    }

    if (input.workerId && input.workerId !== existingAssignment.workerId) {
      throw new Error("Only the assigned worker can respond to this assignment.");
    }

    const timestamp = getRuntimeTimestamp(input.now);
    const nextAssignment: AssignmentRecord = {
      ...existingAssignment,
      status: input.decision === "accept" ? "accepted" : "declined",
      taskStatus: input.decision === "accept" ? "assigned" : "created",
      payoutEligible: false,
      respondedAt: timestamp,
    };
    const nextState: AssignmentState = {
      ...assignmentState,
      assignments: assignmentState.assignments.map((entry) => (entry.id === input.assignmentId ? nextAssignment : entry)),
      auditEvents: [
        ...assignmentState.auditEvents,
        createStoredAuditEvent({
          actorType: "worker",
          actorId: existingAssignment.workerId,
          companyId: company.id,
          subjectType: "assignment",
          subjectId: existingAssignment.id,
          action: input.decision === "accept" ? "task_accepted" : "task_declined",
          payload: {
            taskId: existingAssignment.taskId,
            workerId: existingAssignment.workerId,
            taskStatus: nextAssignment.taskStatus,
            payoutEligible: nextAssignment.payoutEligible,
          },
          createdAt: timestamp,
        }),
      ],
    };

    await repository.writeState(nextState);

    return {
      assignment: serializeAssignment(nextAssignment),
    };
  }

  async function getWorkerInbox(workerId: string) {
    const [assignmentState, onboardingState, workerSnapshot] = await Promise.all([
      repository.readState(),
      onboardingRepository.readState(),
      workerSnapshotProvider(),
    ]);
    const worker = workerSnapshot.workers.find((entry) => entry.id === workerId) ?? null;

    return toWorkerInboxView({
      companyName: onboardingState.company?.name ?? null,
      worker,
      assignments: assignmentState.assignments.filter((assignment) => assignment.workerId === workerId),
    });
  }

  async function getState() {
    return repository.readState();
  }

  async function reset() {
    return repository.reset();
  }

  return {
    createAssignmentProposal,
    getState,
    getWorkerInbox,
    listAssignableWorkers,
    reset,
    respondToAssignment,
  };
}

export const assignmentService = createAssignmentService();
export { createAssignmentRepository };
