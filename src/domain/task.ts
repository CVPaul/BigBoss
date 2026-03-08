import { createStateMachine } from "@/domain/state-machine";
import type { ArtifactType, TaskStatus } from "@/domain/statuses";
import { freezeSnapshot, withAudit } from "@/domain/shared";
import type { TransitionContext, TransitionResult } from "@/domain/shared";

export interface TaskSnapshot {
  readonly id: string;
  readonly title: string;
  readonly whyNow: string;
  readonly expectedArtifactType: ArtifactType;
  readonly budgetCapCents: number;
  readonly deadline: string;
  readonly priority: number;
  readonly acceptanceChecklist: readonly string[];
  readonly status: TaskStatus;
}

export interface CreateTaskInput {
  readonly id: string;
  readonly title: string;
  readonly whyNow: string;
  readonly expectedArtifactType: ArtifactType;
  readonly budgetCapCents: number;
  readonly deadline: string;
  readonly priority?: number;
  readonly acceptanceChecklist: readonly string[];
  readonly status?: TaskStatus;
}

export const taskStateMachine = createStateMachine<TaskStatus>("task", {
  created: ["assigned", "paused", "cancelled"],
  assigned: ["submitted", "paused", "cancelled"],
  submitted: ["verified_passed", "verified_needs_rework", "verified_failed", "disputed", "paused"],
  verified_passed: ["paid", "disputed", "paused"],
  verified_needs_rework: ["assigned", "disputed", "paused"],
  verified_failed: ["disputed", "cancelled", "paused"],
  paid: [],
  paused: ["created", "assigned", "submitted", "verified_passed", "verified_needs_rework", "verified_failed", "disputed", "cancelled"],
  disputed: ["assigned", "verified_failed", "cancelled", "paused"],
  cancelled: [],
});

const taskActionByStatus: Record<TaskStatus, string> = {
  created: "task_created",
  assigned: "task_assigned",
  submitted: "task_submitted",
  verified_passed: "task_verified_passed",
  verified_needs_rework: "task_verified_needs_rework",
  verified_failed: "task_verified_failed",
  paid: "task_paid",
  paused: "task_paused",
  disputed: "task_disputed",
  cancelled: "task_cancelled",
};

export function createTaskSnapshot(input: CreateTaskInput): Readonly<TaskSnapshot> {
  return freezeSnapshot({
    id: input.id,
    title: input.title,
    whyNow: input.whyNow,
    expectedArtifactType: input.expectedArtifactType,
    budgetCapCents: input.budgetCapCents,
    deadline: input.deadline,
    priority: input.priority ?? 0,
    acceptanceChecklist: [...input.acceptanceChecklist],
    status: input.status ?? "created",
  });
}

export function transitionTask(
  task: TaskSnapshot,
  nextStatus: TaskStatus,
  context: TransitionContext,
): TransitionResult<TaskSnapshot> {
  taskStateMachine.assertTransition(task.status, nextStatus);

  return withAudit({
    snapshot: {
      ...task,
      status: nextStatus,
    },
    context,
    subjectType: "task",
    action: taskActionByStatus[nextStatus],
    previousStatus: task.status,
  });
}
