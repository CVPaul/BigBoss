import { createRuntimeId, getRuntimeTimestamp } from "@/lib/demo/deterministic";
import { assignmentRepository, type AssignmentProposalStatus, type AssignmentRepository } from "@/features/assignments";
import { createOnboardingRepository, type OnboardingRepository } from "@/features/onboarding/repository";
import { createPrismaOnboardingRepository } from "@/features/onboarding/prisma-repository";
import { createAuditEvent } from "@/lib/audit/audit-event";
import { createVerificationRuleSet, verifyMarkdownSubmission, verifyUrlSubmission, type VerificationReason } from "@/features/verification";

import { createSubmissionRepository, submissionRepository, type SubmissionRepository } from "./file-store";
import type {
  SerializedSubmission,
  SubmissionAuditEventRecord,
  SubmissionRecord,
  SubmissionState,
  SubmissionWorkspaceView,
} from "./types";

function createId(prefix: string) {
  return createRuntimeId(prefix);
}

function resolveDefaultOnboardingRepository(): OnboardingRepository {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return createOnboardingRepository(process.env.BIGBOSS_ONBOARDING_STATE_PATH);
  }

  return createPrismaOnboardingRepository();
}

function createStoredAuditEvent(args: {
  actorType: SubmissionAuditEventRecord["actorType"];
  actorId: string;
  companyId: string;
  subjectType: SubmissionAuditEventRecord["subjectType"];
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): SubmissionAuditEventRecord {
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

function serializeSubmission(submission: SubmissionRecord): SerializedSubmission {
  return {
    id: submission.id,
    assignment_id: submission.assignmentId,
    task_id: submission.taskId,
    task_title: submission.taskTitle,
    worker_id: submission.workerId,
    attempt_number: submission.attemptNumber,
    max_attempts: submission.maxAttempts,
    artifact_type: submission.artifactType,
    artifact: {
      markdown: submission.artifact.markdown,
      url: submission.artifact.url,
    },
    verification: {
      status: submission.verificationStatus,
      payout_eligible: submission.payoutEligible,
      verified_at: submission.verifiedAt,
      reasons: submission.reasons.map((reason) => ({ ...reason })),
    },
    submitted_at: submission.submittedAt,
    assignment_status: submission.assignmentStatus,
    task_status: submission.taskStatus,
  };
}

function sortNewestFirst<T extends { submittedAt: string }>(items: T[]) {
  return [...items].sort((left, right) => right.submittedAt.localeCompare(left.submittedAt));
}

function requireConfiguredState(repositoryState: Awaited<ReturnType<OnboardingRepository["readState"]>>) {
  if (!repositoryState.company || !repositoryState.founderPolicy) {
    throw new Error("Founder onboarding must be completed before submissions can run.");
  }

  return {
    company: repositoryState.company,
    founderPolicy: repositoryState.founderPolicy,
  };
}

function dedupeReasons(reasons: VerificationReason[]) {
  const seen = new Set<string>();

  return reasons.filter((reason) => {
    const key = `${reason.code}::${reason.checklistItem ?? ""}::${reason.message}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function isSubmissionWorkspaceAssignmentStatus(
  status: AssignmentProposalStatus,
): status is Extract<AssignmentProposalStatus, "accepted" | "completed"> {
  return status === "accepted" || status === "completed";
}

export function createSubmissionService({
  repository = submissionRepository,
  assignments = assignmentRepository,
  onboardingRepository = resolveDefaultOnboardingRepository(),
}: {
  repository?: SubmissionRepository;
  assignments?: AssignmentRepository;
  onboardingRepository?: OnboardingRepository;
} = {}) {
  async function submitArtifact(input: {
    assignmentId: string;
    workerId: string;
    artifactType: "markdown" | "url";
    markdown?: string;
    url?: string;
    now?: Date;
    fetchUrlContent?: Parameters<typeof verifyUrlSubmission>[0]["fetchUrlContent"];
  }) {
    const [submissionState, assignmentState, onboardingState] = await Promise.all([
      repository.readState(),
      assignments.readState(),
      onboardingRepository.readState(),
    ]);
    const { company, founderPolicy } = requireConfiguredState(onboardingState);
    const assignment = assignmentState.assignments.find((entry) => entry.id === input.assignmentId);

    if (!assignment) {
      throw new Error("Assignment not found.");
    }

    if (assignment.workerId !== input.workerId) {
      throw new Error("Only the assigned worker can submit for this assignment.");
    }

    if (assignment.status !== "accepted") {
      throw new Error("Only accepted assignments can receive submissions.");
    }

    const task = onboardingState.tasks.find((entry) => entry.id === assignment.taskId);

    if (!task) {
      throw new Error("Task not found.");
    }

    if (!founderPolicy.allowedArtifactTypes.includes(input.artifactType)) {
      throw new Error("Artifact type is not allowed by founder policy.");
    }

    const taskSubmissions = submissionState.submissions.filter((entry) => entry.assignmentId === input.assignmentId);
    const latestSubmission = sortNewestFirst(taskSubmissions)[0] ?? null;
    const attemptNumber = latestSubmission ? latestSubmission.attemptNumber + 1 : 1;
    const rules = createVerificationRuleSet({
      expectedArtifactType: task.expectedArtifactType,
      acceptanceChecklist: task.acceptanceChecklist,
    });
    const submittedAt = getRuntimeTimestamp(input.now);

    if (latestSubmission?.verificationStatus === "failed") {
      throw new Error("Failed submissions cannot be retried on this assignment.");
    }

    if (attemptNumber > rules.maxAttempts) {
      throw new Error("Max retry policy reached for this assignment.");
    }

    let verification =
      input.artifactType === "markdown"
        ? verifyMarkdownSubmission({
            artifactType: input.artifactType,
            content: input.markdown ?? "",
            rules,
            evaluatedAt: submittedAt,
          })
        : await verifyUrlSubmission({
            artifactType: input.artifactType,
            url: input.url ?? "",
            rules,
            evaluatedAt: submittedAt,
            fetchUrlContent: input.fetchUrlContent,
          });

    if (attemptNumber >= rules.maxAttempts && verification.status === "needs_rework") {
      verification = {
        ...verification,
        status: "failed",
        payoutEligible: false,
        reasons: dedupeReasons([
          ...verification.reasons,
          {
            code: "max_attempts_reached",
            checklistItem: null,
            message: `Submission reached the max retry policy of ${rules.maxAttempts} attempts.`,
            severity: "blocking",
            metadata: {
              maxAttempts: rules.maxAttempts,
              attemptNumber,
            },
          },
        ]),
      };
    }

    const submission: SubmissionRecord = {
      id: createRuntimeId("submission", `${assignment.id}:${attemptNumber}`),
      companyId: company.id,
      assignmentId: assignment.id,
      taskId: assignment.taskId,
      taskTitle: assignment.taskTitle,
      workerId: assignment.workerId,
      workerDisplayName: assignment.workerDisplayName,
      attemptNumber,
      maxAttempts: rules.maxAttempts,
      artifactType: input.artifactType,
      artifact: {
        markdown: input.artifactType === "markdown" ? input.markdown?.trim() ?? "" : null,
        url: input.artifactType === "url" ? input.url ?? null : null,
      },
      verificationStatus: verification.status,
      reasons: dedupeReasons(verification.reasons),
      payoutEligible: verification.payoutEligible,
      submittedAt,
      verifiedAt: verification.evaluatedAt,
      assignmentStatus: verification.status === "passed" ? "completed" : "accepted",
      taskStatus:
        verification.status === "passed"
          ? "verified_passed"
          : verification.status === "needs_rework"
            ? "verified_needs_rework"
            : "verified_failed",
    };

    const nextAssignmentState = {
      ...assignmentState,
      assignments: assignmentState.assignments.map((entry) =>
        entry.id === assignment.id
          ? {
              ...entry,
              payoutEligible: submission.payoutEligible,
              status: submission.assignmentStatus,
              taskStatus: submission.taskStatus,
            }
          : entry,
      ),
    };
    const nextOnboardingState = {
      ...onboardingState,
      tasks: onboardingState.tasks.map((entry) =>
        entry.id === task.id
          ? {
              ...entry,
              status: submission.taskStatus,
              updatedAt: submittedAt,
            }
          : entry,
      ),
      auditEvents: [
        ...onboardingState.auditEvents,
        createStoredAuditEvent({
          actorType: "worker",
          actorId: assignment.workerId,
          companyId: company.id,
          subjectType: "submission",
          subjectId: submission.id,
          action: "submission_received",
          payload: {
            assignmentId: assignment.id,
            taskId: assignment.taskId,
            attemptNumber,
            artifactType: input.artifactType,
          },
          createdAt: submittedAt,
        }),
        createStoredAuditEvent({
          actorType: "system",
          actorId: "bigboss",
          companyId: company.id,
          subjectType: "verification",
          subjectId: submission.id,
          action: "verification_completed",
          payload: {
            assignmentId: assignment.id,
            taskId: assignment.taskId,
            status: submission.verificationStatus,
            payoutEligible: submission.payoutEligible,
            reasons: submission.reasons,
          },
          createdAt: verification.evaluatedAt,
        }),
      ],
    };
    const nextSubmissionState: SubmissionState = {
      ...submissionState,
      submissions: [...submissionState.submissions, submission],
      auditEvents: [
        ...submissionState.auditEvents,
        createStoredAuditEvent({
          actorType: "worker",
          actorId: assignment.workerId,
          companyId: company.id,
          subjectType: "submission",
          subjectId: submission.id,
          action: "submission_received",
          payload: {
            assignmentId: assignment.id,
            taskId: assignment.taskId,
            attemptNumber,
            artifactType: input.artifactType,
          },
          createdAt: submittedAt,
        }),
        createStoredAuditEvent({
          actorType: "system",
          actorId: "bigboss",
          companyId: company.id,
          subjectType: "verification",
          subjectId: submission.id,
          action: "verification_completed",
          payload: {
            assignmentId: assignment.id,
            taskId: assignment.taskId,
            status: submission.verificationStatus,
            payoutEligible: submission.payoutEligible,
            reasons: submission.reasons,
          },
          createdAt: verification.evaluatedAt,
        }),
      ],
    };

    await Promise.all([
      repository.writeState(nextSubmissionState),
      assignments.writeState(nextAssignmentState),
      onboardingRepository.writeState(nextOnboardingState),
    ]);

    return {
      submission: serializeSubmission(submission),
    };
  }

  async function getWorkerSubmissionWorkspace(workerId: string): Promise<SubmissionWorkspaceView> {
    const [submissionState, assignmentState, onboardingState] = await Promise.all([
      repository.readState(),
      assignments.readState(),
      onboardingRepository.readState(),
    ]);
    const { company } = requireConfiguredState(onboardingState);
    const assignment = sortNewestFirst(
      assignmentState.assignments
        .filter((entry) => entry.workerId === workerId && (entry.status === "accepted" || entry.status === "completed"))
        .map((entry) => ({ ...entry, submittedAt: entry.proposedAt })),
    )[0];

    if (!assignment) {
      const worker = assignmentState.assignments.find((entry) => entry.workerId === workerId);

      return {
        companyName: company.name,
        worker: worker
          ? {
              id: worker.workerId,
              displayName: worker.workerDisplayName,
            }
          : null,
        assignment: null,
        workspaceState: worker ? "assignment_unavailable" : "worker_not_found",
      };
    }

    const task = onboardingState.tasks.find((entry) => entry.id === assignment.taskId);

    if (!task) {
      return {
        companyName: company.name,
        worker: {
          id: assignment.workerId,
          displayName: assignment.workerDisplayName,
        },
        assignment: null,
        workspaceState: "assignment_unavailable",
      };
    }

    const rules = createVerificationRuleSet({
      expectedArtifactType: task.expectedArtifactType,
      acceptanceChecklist: task.acceptanceChecklist,
    });
    const latestSubmission = sortNewestFirst(
      submissionState.submissions
        .filter((entry) => entry.assignmentId === assignment.id)
        .map((entry) => ({ ...entry })),
    )[0] ?? null;
    const nextAttemptNumber = latestSubmission ? latestSubmission.attemptNumber + 1 : 1;
    const canSubmit =
      assignment.status === "accepted" &&
      latestSubmission?.verificationStatus !== "failed" &&
      nextAttemptNumber <= rules.maxAttempts;
    const workspaceState =
      assignment.status === "completed"
        ? "completed"
        : latestSubmission?.verificationStatus === "failed" || nextAttemptNumber > rules.maxAttempts
          ? "retry_blocked"
          : "ready";

    if (!isSubmissionWorkspaceAssignmentStatus(assignment.status)) {
      throw new Error("Submission workspace requires an accepted or completed assignment.");
    }

    const workspaceAssignmentStatus = assignment.status === "completed" ? "completed" : "accepted";

    return {
      companyName: company.name,
      worker: {
        id: assignment.workerId,
        displayName: assignment.workerDisplayName,
      },
      assignment: {
        id: assignment.id,
        status: workspaceAssignmentStatus,
        attempt_number: nextAttemptNumber,
        max_attempts: rules.maxAttempts,
        can_submit: canSubmit,
        task_payload: {
          title: assignment.taskTitle,
          why_now: assignment.whyNow,
          expected_artifact_type: assignment.expectedArtifactType,
          deadline: assignment.deadline,
          budget_cap: assignment.budgetCapCents,
          priority: assignment.priority,
          acceptance_checklist: [...assignment.acceptanceChecklist],
          verification_rules: rules,
        },
        latest_submission: latestSubmission ? serializeSubmission(latestSubmission) : null,
      },
      workspaceState,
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
    getWorkerSubmissionWorkspace,
    reset,
    submitArtifact,
  };
}

export const submissionService = createSubmissionService();
export { createSubmissionRepository };
