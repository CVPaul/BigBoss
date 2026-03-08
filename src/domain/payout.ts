import { createStateMachine } from "@/domain/state-machine";
import type { PayoutStatus } from "@/domain/statuses";
import { freezeSnapshot, withAudit } from "@/domain/shared";
import type { TransitionContext, TransitionResult } from "@/domain/shared";

export interface PayoutSnapshot {
  readonly id: string;
  readonly taskId: string;
  readonly workerId: string;
  readonly amountCents: number;
  readonly status: PayoutStatus;
  readonly blockedReason?: string;
}

export const payoutStateMachine = createStateMachine<PayoutStatus>("payout", {
  draft: ["created", "blocked", "cancelled"],
  created: ["paid", "failed", "cancelled"],
  blocked: ["created", "cancelled"],
  paid: [],
  failed: [],
  cancelled: [],
});

const payoutActionByStatus: Record<PayoutStatus, string> = {
  draft: "payout_draft",
  created: "payout_created",
  blocked: "payout_blocked",
  paid: "payout_paid",
  failed: "payout_failed",
  cancelled: "payout_cancelled",
};

export function createPayoutSnapshot(input: PayoutSnapshot): Readonly<PayoutSnapshot> {
  return freezeSnapshot({ ...input });
}

export function transitionPayout(
  payout: PayoutSnapshot,
  nextStatus: PayoutStatus,
  context: TransitionContext,
): TransitionResult<PayoutSnapshot> {
  payoutStateMachine.assertTransition(payout.status, nextStatus);

  return withAudit({
    snapshot: {
      ...payout,
      status: nextStatus,
      blockedReason: nextStatus === "blocked" ? payout.blockedReason ?? "policy_blocked" : payout.blockedReason,
    },
    context,
    subjectType: "payout",
    action: payoutActionByStatus[nextStatus],
    previousStatus: payout.status,
  });
}
