import { DomainTransitionError, createWorkerSnapshot, transitionWorker } from "@/domain";

import { createTransitionContext } from "./helpers";

describe("workerStateMachine", () => {
  it("allows applied -> approved_pool -> active", () => {
    const worker = createWorkerSnapshot({
      id: "worker_123",
      lane: "public_applicant",
      displayName: "Alex Writer",
      status: "applied",
      payoutReady: false,
    });

    const approved = transitionWorker(worker, "approved_pool", createTransitionContext());
    const active = transitionWorker(approved.snapshot, "active", {
      ...createTransitionContext(),
      auditTrail: approved.auditTrail,
      payload: { taskId: "task_123" },
    });

    expect(active.snapshot.status).toBe("active");
    expect(active.auditTrail.events.map((event) => event.action)).toEqual([
      "worker_approved_pool",
      "worker_activated",
    ]);
  });

  it("rejects applied -> active", () => {
    const worker = createWorkerSnapshot({
      id: "worker_456",
      lane: "pre_vetted",
      displayName: "Casey Editor",
      status: "applied",
      payoutReady: false,
    });

    expect(() => transitionWorker(worker, "active", createTransitionContext())).toThrowError(
      new DomainTransitionError("worker", "applied", "active"),
    );
  });
});
