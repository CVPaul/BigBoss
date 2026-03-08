import { createStateMachine } from "@/domain/state-machine";
import type { ArtifactType, SubmissionStatus } from "@/domain/statuses";
import { freezeSnapshot, withAudit } from "@/domain/shared";
import type { TransitionContext, TransitionResult } from "@/domain/shared";

export interface SubmissionSnapshot {
  readonly id: string;
  readonly taskId: string;
  readonly workerId: string;
  readonly artifactType: ArtifactType;
  readonly attemptNumber: number;
  readonly status: SubmissionStatus;
}

export const submissionStateMachine = createStateMachine<SubmissionStatus>("submission", {
  draft: ["submitted"],
  submitted: ["needs_rework", "passed", "failed"],
  needs_rework: ["submitted"],
  passed: [],
  failed: [],
});

const submissionActionByStatus: Record<SubmissionStatus, string> = {
  draft: "submission_draft",
  submitted: "submission_received",
  needs_rework: "submission_needs_rework",
  passed: "submission_passed",
  failed: "submission_failed",
};

export function createSubmissionSnapshot(input: SubmissionSnapshot): Readonly<SubmissionSnapshot> {
  return freezeSnapshot({ ...input });
}

export function transitionSubmission(
  submission: SubmissionSnapshot,
  nextStatus: SubmissionStatus,
  context: TransitionContext,
): TransitionResult<SubmissionSnapshot> {
  submissionStateMachine.assertTransition(submission.status, nextStatus);

  return withAudit({
    snapshot: {
      ...submission,
      status: nextStatus,
      attemptNumber:
        submission.status === "needs_rework" && nextStatus === "submitted"
          ? submission.attemptNumber + 1
          : submission.attemptNumber,
    },
    context,
    subjectType: "submission",
    action: submissionActionByStatus[nextStatus],
    previousStatus: submission.status,
  });
}
