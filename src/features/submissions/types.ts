import type { ArtifactType, VerificationStatus } from "@/domain";
import type { AuditActorType, AuditSubjectType } from "@/lib/audit/audit-event";

import type { AssignmentServiceTaskStatus } from "@/features/assignments/types";
import type { VerificationReason, VerificationRuleSet } from "@/features/verification";

export interface SubmissionArtifactRecord {
  readonly markdown: string | null;
  readonly url: string | null;
}

export interface SubmissionRecord {
  readonly id: string;
  readonly companyId: string;
  readonly assignmentId: string;
  readonly taskId: string;
  readonly taskTitle: string;
  readonly workerId: string;
  readonly workerDisplayName: string;
  readonly attemptNumber: number;
  readonly maxAttempts: number;
  readonly artifactType: ArtifactType;
  readonly artifact: SubmissionArtifactRecord;
  readonly verificationStatus: VerificationStatus;
  readonly reasons: VerificationReason[];
  readonly payoutEligible: boolean;
  readonly submittedAt: string;
  readonly verifiedAt: string;
  readonly assignmentStatus: "accepted" | "completed";
  readonly taskStatus: AssignmentServiceTaskStatus;
}

export interface SubmissionAuditEventRecord {
  readonly id: string;
  readonly createdAt: string;
  readonly companyId: string;
  readonly actorType: AuditActorType;
  readonly actorId: string;
  readonly subjectType: AuditSubjectType;
  readonly subjectId: string;
  readonly action: string;
  readonly payload: Record<string, unknown>;
}

export interface SubmissionState {
  readonly version: 1;
  readonly submissions: SubmissionRecord[];
  readonly auditEvents: SubmissionAuditEventRecord[];
}

export interface SerializedSubmission {
  readonly id: string;
  readonly assignment_id: string;
  readonly task_id: string;
  readonly task_title: string;
  readonly worker_id: string;
  readonly attempt_number: number;
  readonly max_attempts: number;
  readonly artifact_type: ArtifactType;
  readonly artifact: SubmissionArtifactRecord;
  readonly verification: {
    readonly status: VerificationStatus;
    readonly payout_eligible: boolean;
    readonly verified_at: string;
    readonly reasons: VerificationReason[];
  };
  readonly submitted_at: string;
  readonly assignment_status: "accepted" | "completed";
  readonly task_status: AssignmentServiceTaskStatus;
}

export interface SubmissionWorkspaceView {
  readonly companyName: string | null;
  readonly worker:
    | {
        readonly id: string;
        readonly displayName: string;
      }
    | null;
  readonly assignment:
    | {
        readonly id: string;
        readonly status: "accepted" | "completed";
        readonly attempt_number: number;
        readonly max_attempts: number;
        readonly can_submit: boolean;
        readonly task_payload: {
          readonly title: string;
          readonly why_now: string;
          readonly expected_artifact_type: ArtifactType;
          readonly deadline: string;
          readonly budget_cap: number;
          readonly priority: number;
          readonly acceptance_checklist: string[];
          readonly verification_rules: VerificationRuleSet;
        };
        readonly latest_submission: SerializedSubmission | null;
      }
    | null;
  readonly workspaceState: "worker_not_found" | "assignment_unavailable" | "ready" | "retry_blocked" | "completed";
}
