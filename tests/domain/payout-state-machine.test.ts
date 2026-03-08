import { DomainTransitionError, createPayoutSnapshot, transitionPayout } from "@/domain";

import { createTransitionContext } from "./helpers";

describe("payoutStateMachine", () => {
  it("allows draft -> blocked -> created -> paid", () => {
    const payout = createPayoutSnapshot({
      id: "payout_123",
      taskId: "task_123",
      workerId: "worker_123",
      amountCents: 6000,
      status: "draft",
      blockedReason: "payout_blocked_paused",
    });

    const blocked = transitionPayout(payout, "blocked", createTransitionContext());
    const created = transitionPayout(blocked.snapshot, "created", {
      ...createTransitionContext(),
      auditTrail: blocked.auditTrail,
    });
    const paid = transitionPayout(created.snapshot, "paid", {
      ...createTransitionContext(),
      auditTrail: created.auditTrail,
    });

    expect(blocked.snapshot.blockedReason).toBe("payout_blocked_paused");
    expect(paid.snapshot.status).toBe("paid");
    expect(paid.auditTrail.events.map((event) => event.action)).toEqual([
      "payout_blocked",
      "payout_created",
      "payout_paid",
    ]);
  });

  it("rejects draft -> paid", () => {
    const payout = createPayoutSnapshot({
      id: "payout_456",
      taskId: "task_456",
      workerId: "worker_456",
      amountCents: 5000,
      status: "draft",
    });

    expect(() => transitionPayout(payout, "paid", createTransitionContext())).toThrowError(
      new DomainTransitionError("payout", "draft", "paid"),
    );
  });
});
