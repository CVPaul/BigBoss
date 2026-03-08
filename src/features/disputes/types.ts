import type { DisputeStatus, TaskStatus } from "@/domain";
import type { AuditActorType, AuditSubjectType } from "@/lib/audit/audit-event";

export type DisputeResolutionOutcome = "uphold" | "reject";

export interface DisputeRecord {
  readonly id: string;
  readonly companyId: string;
  readonly taskId: string;
  readonly assignmentId: string;
  readonly submissionId: string;
  readonly workerId: string;
  readonly workerReason: string;
  readonly status: DisputeStatus;
  readonly taskStatusBeforeFreeze: Exclude<TaskStatus, "disputed">;
  readonly openedAt: string;
  readonly reviewedAt: string | null;
  readonly resolutionOutcome: DisputeResolutionOutcome | null;
  readonly resolutionNotes: string | null;
}

export interface DisputeAuditEventRecord {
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

export interface DisputeState {
  readonly version: 1;
  readonly disputes: DisputeRecord[];
  readonly auditEvents: DisputeAuditEventRecord[];
}

export interface SerializedDispute {
  readonly id: string;
  readonly task_id: string;
  readonly assignment_id: string;
  readonly submission_id: string;
  readonly worker_id: string;
  readonly worker_reason: string;
  readonly status: DisputeStatus;
  readonly task_status_before_freeze: Exclude<TaskStatus, "disputed">;
  readonly opened_at: string;
  readonly reviewed_at: string | null;
  readonly resolution_outcome: DisputeResolutionOutcome | null;
  readonly resolution_notes: string | null;
}
