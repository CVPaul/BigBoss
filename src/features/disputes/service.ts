import { randomUUID } from "node:crypto";

import {
  assignmentRepository,
  type AssignmentAuditEventRecord,
  type AssignmentRepository,
  type AssignmentServiceTaskStatus,
  type AssignmentState,
} from "@/features/assignments";
import { createOnboardingRepository, type OnboardingRepository } from "@/features/onboarding/repository";
import { createPrismaOnboardingRepository } from "@/features/onboarding/prisma-repository";
import type { FounderOnboardingState } from "@/features/onboarding/types";
import { submissionRepository, type SubmissionRepository } from "@/features/submissions";
import { createAuditEvent } from "@/lib/audit/audit-event";

import { createDisputeRepository, disputeRepository, type DisputeRepository } from "./file-store";
import type {
  DisputeAuditEventRecord,
  DisputeRecord,
  DisputeResolutionOutcome,
  DisputeState,
  SerializedDispute,
} from "./types";

function createId(prefix: string) {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

function resolveDefaultOnboardingRepository(): OnboardingRepository {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return createOnboardingRepository(process.env.BIGBOSS_ONBOARDING_STATE_PATH);
  }

  return createPrismaOnboardingRepository();
}

function createStoredDisputeAuditEvent(args: {
  actorType: DisputeAuditEventRecord["actorType"];
  actorId: string;
  companyId: string;
  subjectType: DisputeAuditEventRecord["subjectType"];
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}) {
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
    id: createId("audit"),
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

function serializeDispute(dispute: DisputeRecord): SerializedDispute {
  return {
    id: dispute.id,
    task_id: dispute.taskId,
    assignment_id: dispute.assignmentId,
    submission_id: dispute.submissionId,
    worker_id: dispute.workerId,
    worker_reason: dispute.workerReason,
    status: dispute.status,
    task_status_before_freeze: dispute.taskStatusBeforeFreeze,
    opened_at: dispute.openedAt,
    reviewed_at: dispute.reviewedAt,
    resolution_outcome: dispute.resolutionOutcome,
    resolution_notes: dispute.resolutionNotes,
  };
}

function requireConfiguredState(repositoryState: Awaited<ReturnType<OnboardingRepository["readState"]>>) {
  if (!repositoryState.company || !repositoryState.founderPolicy) {
    throw new Error("Founder onboarding must be completed before disputes can run.");
  }

  return {
    company: repositoryState.company,
  };
}

function createAssignmentAuditEvent(args: {
  actorType: AssignmentAuditEventRecord["actorType"];
  actorId: string;
  companyId: string;
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): AssignmentAuditEventRecord {
  return createStoredDisputeAuditEvent({
    actorType: args.actorType,
    actorId: args.actorId,
    companyId: args.companyId,
    subjectType: "assignment",
    subjectId: args.subjectId,
    action: args.action,
    payload: args.payload,
    createdAt: args.createdAt,
  });
}

export function createDisputeService({
  repository = disputeRepository,
  assignments = assignmentRepository,
  submissions = submissionRepository,
  onboardingRepository,
}: {
  repository?: DisputeRepository;
  assignments?: AssignmentRepository;
  submissions?: SubmissionRepository;
  onboardingRepository?: OnboardingRepository;
} = {}) {
  function getOnboardingRepository() {
    return onboardingRepository ?? resolveDefaultOnboardingRepository();
  }

  async function requestReview(input: {
    assignmentId: string;
    workerId: string;
    reason: string;
    submissionId?: string;
    now?: Date;
  }) {
    const currentOnboardingRepository = getOnboardingRepository();
    const [disputeState, assignmentState, submissionState, onboardingState] = await Promise.all([
      repository.readState(),
      assignments.readState(),
      submissions.readState(),
      currentOnboardingRepository.readState(),
    ]);
    const { company } = requireConfiguredState(onboardingState);
    const assignment = assignmentState.assignments.find((entry) => entry.id === input.assignmentId);

    if (!assignment) {
      throw new Error("Assignment not found.");
    }

    if (assignment.workerId !== input.workerId) {
      throw new Error("Only the assigned worker can request review for this task.");
    }

    const submission = input.submissionId
      ? submissionState.submissions.find((entry) => entry.id === input.submissionId)
      : [...submissionState.submissions]
          .sort((left, right) => right.submittedAt.localeCompare(left.submittedAt))
          .find((entry) => entry.assignmentId === input.assignmentId);

    if (!submission || submission.assignmentId !== assignment.id) {
      throw new Error("Failed submission not found.");
    }

    if (submission.verificationStatus !== "failed") {
      throw new Error("Only failed submissions can enter dispute review.");
    }

    if (disputeState.disputes.some((entry) => entry.taskId === assignment.taskId && (entry.status === "open" || entry.status === "under_review"))) {
      throw new Error("Task already has an open dispute.");
    }

    const task = onboardingState.tasks.find((entry) => entry.id === assignment.taskId);

    if (!task) {
      throw new Error("Task not found.");
    }

    const timestamp = (input.now ?? new Date()).toISOString();
    const dispute: DisputeRecord = {
      id: createId("dispute"),
      companyId: company.id,
      taskId: assignment.taskId,
      assignmentId: assignment.id,
      submissionId: submission.id,
      workerId: assignment.workerId,
      workerReason: input.reason.trim(),
      status: "open",
      taskStatusBeforeFreeze: task.status === "disputed" ? "verified_failed" : task.status,
      openedAt: timestamp,
      reviewedAt: null,
      resolutionOutcome: null,
      resolutionNotes: null,
    };
    const nextDisputeState: DisputeState = {
      ...disputeState,
      disputes: [...disputeState.disputes, dispute],
      auditEvents: [
        ...disputeState.auditEvents,
        createStoredDisputeAuditEvent({
          actorType: "worker",
          actorId: assignment.workerId,
          companyId: company.id,
          subjectType: "dispute",
          subjectId: dispute.id,
          action: "dispute_opened",
          payload: {
            taskId: assignment.taskId,
            assignmentId: assignment.id,
            submissionId: submission.id,
          },
          createdAt: timestamp,
        }),
      ],
    };
    const nextAssignmentState: AssignmentState = {
      ...assignmentState,
      assignments: assignmentState.assignments.map((entry) =>
        entry.id === assignment.id
          ? {
              ...entry,
              taskStatus: "disputed" as const,
              payoutEligible: false,
            }
          : entry,
      ),
      auditEvents: [
        ...assignmentState.auditEvents,
        createAssignmentAuditEvent({
          actorType: "worker",
          actorId: assignment.workerId,
          companyId: company.id,
          subjectId: assignment.id,
          action: "task_disputed",
          payload: {
            taskId: assignment.taskId,
            disputeId: dispute.id,
            submissionId: submission.id,
          },
          createdAt: timestamp,
        }),
      ],
    };
    const nextOnboardingState: FounderOnboardingState = {
      ...onboardingState,
      tasks: onboardingState.tasks.map((entry) =>
        entry.id === assignment.taskId
          ? {
              ...entry,
              status: "disputed" as const,
              updatedAt: timestamp,
            }
          : entry,
      ),
      auditEvents: [
        ...onboardingState.auditEvents,
        createStoredDisputeAuditEvent({
          actorType: "worker",
          actorId: assignment.workerId,
          companyId: company.id,
          subjectType: "task",
          subjectId: assignment.taskId,
          action: "task_disputed",
          payload: {
            disputeId: dispute.id,
            assignmentId: assignment.id,
            submissionId: submission.id,
          },
          createdAt: timestamp,
        }),
      ],
    };

    await Promise.all([
      repository.writeState(nextDisputeState),
      assignments.writeState(nextAssignmentState),
      currentOnboardingRepository.writeState(nextOnboardingState),
    ]);

    return {
      dispute: serializeDispute(dispute),
    };
  }

  async function resolveReview(input: {
    disputeId: string;
    outcome: DisputeResolutionOutcome;
    resolutionNotes?: string;
    now?: Date;
  }) {
    const currentOnboardingRepository = getOnboardingRepository();
    const [disputeState, assignmentState, onboardingState] = await Promise.all([
      repository.readState(),
      assignments.readState(),
      currentOnboardingRepository.readState(),
    ]);
    const { company } = requireConfiguredState(onboardingState);
    const dispute = disputeState.disputes.find((entry) => entry.id === input.disputeId);

    if (!dispute) {
      throw new Error("Dispute not found.");
    }

    if (dispute.status !== "open" && dispute.status !== "under_review") {
      throw new Error("Only open disputes can be resolved.");
    }

    const assignment = assignmentState.assignments.find((entry) => entry.id === dispute.assignmentId);

    if (!assignment) {
      throw new Error("Assignment not found.");
    }

    const task = onboardingState.tasks.find((entry) => entry.id === dispute.taskId);

    if (!task) {
      throw new Error("Task not found.");
    }

    const timestamp = (input.now ?? new Date()).toISOString();
    const resolvedStatus = input.outcome === "uphold" ? "resolved_upheld" : "resolved_rejected";
    const restoredTaskStatus: Extract<AssignmentServiceTaskStatus, "assigned" | "verified_failed"> =
      input.outcome === "uphold" ? "assigned" : "verified_failed";
    const resolvedDispute: DisputeRecord = {
      ...dispute,
      status: resolvedStatus,
      reviewedAt: timestamp,
      resolutionOutcome: input.outcome,
      resolutionNotes: input.resolutionNotes?.trim() || null,
    };
    const nextDisputeState: DisputeState = {
      ...disputeState,
      disputes: disputeState.disputes.map((entry) => (entry.id === dispute.id ? resolvedDispute : entry)),
      auditEvents: [
        ...disputeState.auditEvents,
        createStoredDisputeAuditEvent({
          actorType: "founder",
          actorId: "founder_1",
          companyId: company.id,
          subjectType: "dispute",
          subjectId: dispute.id,
          action: input.outcome === "uphold" ? "dispute_resolved_upheld" : "dispute_resolved_rejected",
          payload: {
            taskId: dispute.taskId,
            restoredTaskStatus,
            resolutionNotes: resolvedDispute.resolutionNotes,
          },
          createdAt: timestamp,
        }),
      ],
    };
    const nextAssignmentState: AssignmentState = {
      ...assignmentState,
      assignments: assignmentState.assignments.map((entry) =>
        entry.id === assignment.id
          ? {
              ...entry,
              status: "accepted" as const,
              taskStatus: restoredTaskStatus,
              payoutEligible: false,
            }
          : entry,
      ),
      auditEvents: [
        ...assignmentState.auditEvents,
        createAssignmentAuditEvent({
          actorType: "founder",
          actorId: "founder_1",
          companyId: company.id,
          subjectId: assignment.id,
          action: input.outcome === "uphold" ? "dispute_resolved_upheld" : "dispute_resolved_rejected",
          payload: {
            taskId: dispute.taskId,
            restoredTaskStatus,
          },
          createdAt: timestamp,
        }),
      ],
    };
    const nextOnboardingState: FounderOnboardingState = {
      ...onboardingState,
      tasks: onboardingState.tasks.map((entry) =>
        entry.id === dispute.taskId
          ? {
              ...entry,
              status: restoredTaskStatus,
              updatedAt: timestamp,
            }
          : entry,
      ),
      auditEvents: [
        ...onboardingState.auditEvents,
        createStoredDisputeAuditEvent({
          actorType: "founder",
          actorId: "founder_1",
          companyId: company.id,
          subjectType: "task",
          subjectId: dispute.taskId,
          action: input.outcome === "uphold" ? "dispute_resolved_upheld" : "dispute_resolved_rejected",
          payload: {
            disputeId: dispute.id,
            restoredTaskStatus,
          },
          createdAt: timestamp,
        }),
      ],
    };

    await Promise.all([
      repository.writeState(nextDisputeState),
      assignments.writeState(nextAssignmentState),
      currentOnboardingRepository.writeState(nextOnboardingState),
    ]);

    return {
      dispute: serializeDispute(resolvedDispute),
    };
  }

  async function getState() {
    return repository.readState();
  }

  async function reset() {
    return repository.reset();
  }

  return {
    getState,
    requestReview,
    resolveReview,
    reset,
  };
}

export const disputeService = createDisputeService();
export { createDisputeRepository };
