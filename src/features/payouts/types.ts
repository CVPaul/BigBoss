import type { PayoutStatus, VerificationStatus } from "@/domain";
import type { AuditActorType, AuditSubjectType } from "@/lib/audit/audit-event";

export type PayoutBlockedReason =
  | "payout_blocked_paused"
  | "payout_blocked_dispute"
  | "payout_blocked_existing_payout"
  | "payout_blocked_verification"
  | "payout_blocked_worker_not_ready"
  | "payout_blocked_budget_cap"
  | "payout_blocked_daily_budget";

export interface PayoutRecord {
  readonly id: string;
  readonly companyId: string;
  readonly taskId: string;
  readonly assignmentId: string | null;
  readonly submissionId: string | null;
  readonly workerId: string | null;
  readonly amountCents: number;
  readonly status: Extract<PayoutStatus, "created" | "blocked">;
  readonly blockedReason: PayoutBlockedReason | null;
  readonly verificationStatus: VerificationStatus | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PayoutAuditEventRecord {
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

export interface PayoutState {
  readonly version: 1;
  readonly payouts: PayoutRecord[];
  readonly auditEvents: PayoutAuditEventRecord[];
}

export interface SerializedPayout {
  readonly id: string;
  readonly task_id: string;
  readonly assignment_id: string | null;
  readonly submission_id: string | null;
  readonly worker_id: string | null;
  readonly amount_cents: number;
  readonly status: Extract<PayoutStatus, "created" | "blocked">;
  readonly blocked_reason: PayoutBlockedReason | null;
  readonly verification_status: VerificationStatus | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface PayoutBudgetSnapshot {
  readonly daily_budget_cap_cents: number;
  readonly spent_today_cents: number;
  readonly remaining_daily_budget_cents: number;
}

export interface CreatePayoutResult {
  readonly payout: SerializedPayout;
  readonly budget: PayoutBudgetSnapshot;
}
