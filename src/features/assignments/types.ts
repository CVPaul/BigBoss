import type { ArtifactType, AssignmentStatus, TaskStatus, WorkerLane, WorkerStatus } from "@/domain";
import type { AuditActorType, AuditSubjectType } from "@/lib/audit/audit-event";

export type AssignmentDecision = "accept" | "decline";
export type AssignmentServiceTaskStatus = Extract<
  TaskStatus,
  "created" | "assigned" | "submitted" | "verified_passed" | "verified_needs_rework" | "verified_failed" | "disputed"
>;
export type AssignmentProposalStatus = Extract<AssignmentStatus, "proposed" | "accepted" | "declined" | "completed">;

export interface AssignmentRecord {
  readonly id: string;
  readonly companyId: string;
  readonly taskId: string;
  readonly taskTitle: string;
  readonly expectedArtifactType: ArtifactType;
  readonly workerId: string;
  readonly workerDisplayName: string;
  readonly workerLane: WorkerLane;
  readonly workerStatus: WorkerStatus;
  readonly whyNow: string;
  readonly deadline: string;
  readonly budgetCapCents: number;
  readonly priority: number;
  readonly acceptanceChecklist: string[];
  readonly status: AssignmentProposalStatus;
  readonly taskStatus: AssignmentServiceTaskStatus;
  readonly payoutEligible: boolean;
  readonly proposedAt: string;
  readonly respondedAt: string | null;
}

export interface AssignmentAuditEventRecord {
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

export interface AssignmentState {
  readonly version: 1;
  readonly assignments: AssignmentRecord[];
  readonly auditEvents: AssignmentAuditEventRecord[];
}

export interface AssignableWorkerCandidate {
  readonly id: string;
  readonly lane: WorkerLane;
  readonly status: WorkerStatus;
  readonly displayName: string;
  readonly email: string;
}

export interface SerializedAssignment {
  readonly id: string;
  readonly task_id: string;
  readonly task_title: string;
  readonly worker_id: string;
  readonly worker_display_name: string;
  readonly worker_lane: WorkerLane;
  readonly worker_status: WorkerStatus;
  readonly why_now: string;
  readonly deadline: string;
  readonly budget_cap: number;
  readonly priority: number;
  readonly acceptance_checklist: string[];
  readonly status: AssignmentProposalStatus;
  readonly task_status: AssignmentServiceTaskStatus;
  readonly payout_eligible: boolean;
  readonly proposed_at: string;
  readonly responded_at: string | null;
}

export interface WorkerInboxView {
  readonly companyName: string | null;
  readonly approvalRequired: boolean;
  readonly inboxState: "worker_not_found" | "approval_required" | "empty" | "pending_response" | "accepted";
  readonly worker:
    | {
        readonly id: string;
        readonly displayName: string;
        readonly lane: WorkerLane;
        readonly status: WorkerStatus;
      }
    | null;
  readonly currentAssignment:
    | {
        readonly id: string;
        readonly assignedAt: string;
        readonly status: AssignmentProposalStatus;
        readonly task_payload: {
          readonly title: string;
          readonly why_now: string;
          readonly expected_artifact_type: ArtifactType;
          readonly deadline: string;
          readonly budget_cap: number;
          readonly priority: number;
          readonly acceptance_checklist: string[];
        };
      }
    | null;
}
