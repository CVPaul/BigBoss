import { createStateMachine } from "@/domain/state-machine";
import type { WorkerLane, WorkerStatus } from "@/domain/statuses";
import { freezeSnapshot, withAudit } from "@/domain/shared";
import type { TransitionContext, TransitionResult } from "@/domain/shared";

export interface WorkerSnapshot {
  readonly id: string;
  readonly lane: WorkerLane;
  readonly displayName: string;
  readonly status: WorkerStatus;
  readonly payoutReady: boolean;
}

export const workerStateMachine = createStateMachine<WorkerStatus>("worker", {
  applied: ["pending_review", "approved_pool", "rejected"],
  pending_review: ["approved_pool", "rejected"],
  approved_pool: ["active", "suspended", "rejected"],
  active: ["approved_pool", "suspended", "rejected"],
  suspended: ["approved_pool", "rejected"],
  rejected: [],
});

const workerActionByStatus: Record<WorkerStatus, string> = {
  applied: "worker_applied",
  pending_review: "worker_pending_review",
  approved_pool: "worker_approved_pool",
  active: "worker_activated",
  suspended: "worker_suspended",
  rejected: "worker_rejected",
};

export function createWorkerSnapshot(input: WorkerSnapshot): Readonly<WorkerSnapshot> {
  return freezeSnapshot({ ...input });
}

export function transitionWorker(
  worker: WorkerSnapshot,
  nextStatus: WorkerStatus,
  context: TransitionContext,
): TransitionResult<WorkerSnapshot> {
  workerStateMachine.assertTransition(worker.status, nextStatus);

  return withAudit({
    snapshot: {
      ...worker,
      status: nextStatus,
    },
    context,
    subjectType: "worker",
    action: workerActionByStatus[nextStatus],
    previousStatus: worker.status,
  });
}
