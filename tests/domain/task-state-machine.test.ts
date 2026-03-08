import { DomainTransitionError, createTaskSnapshot, transitionTask } from "@/domain";

import { createTransitionContext } from "./helpers";

describe("taskStateMachine", () => {
  it("allows the happy path created -> assigned -> submitted -> verified_passed -> paid", () => {
    const baseContext = createTransitionContext();
    const task = createTaskSnapshot({
      id: "task_123",
      title: "Publish landing page article",
      whyNow: "Traffic growth needs a new SEO page this week.",
      expectedArtifactType: "markdown",
      budgetCapCents: 6000,
      deadline: "2026-03-10T00:00:00.000Z",
      acceptanceChecklist: ["Contains intro", "Contains CTA"],
    });

    const assigned = transitionTask(task, "assigned", {
      ...baseContext,
      payload: { assignmentId: "assignment_123" },
    });
    const submitted = transitionTask(assigned.snapshot, "submitted", {
      ...baseContext,
      auditTrail: assigned.auditTrail,
      payload: { submissionId: "submission_123" },
    });
    const verified = transitionTask(submitted.snapshot, "verified_passed", {
      ...baseContext,
      auditTrail: submitted.auditTrail,
      payload: { verificationId: "verification_123" },
    });
    const paid = transitionTask(verified.snapshot, "paid", {
      ...baseContext,
      auditTrail: verified.auditTrail,
      payload: { payoutId: "payout_123" },
    });

    expect(paid.snapshot.status).toBe("paid");
    expect(paid.auditTrail.events.map((event) => event.action)).toEqual([
      "task_assigned",
      "task_submitted",
      "task_verified_passed",
      "task_paid",
    ]);
    expect(paid.auditTrail.events.map((event) => event.payload.to)).toEqual([
      "assigned",
      "submitted",
      "verified_passed",
      "paid",
    ]);
  });

  it("rejects created -> paid and does not emit payout audit", () => {
    const context = createTransitionContext();
    const task = createTaskSnapshot({
      id: "task_456",
      title: "Draft social post",
      whyNow: "We need a same-day social promo.",
      expectedArtifactType: "markdown",
      budgetCapCents: 2000,
      deadline: "2026-03-08T00:00:00.000Z",
      acceptanceChecklist: ["Has headline"],
    });

    expect(() => transitionTask(task, "paid", context)).toThrowError(
      new DomainTransitionError("task", "created", "paid"),
    );
    expect(context.auditTrail?.events).toHaveLength(0);
    expect(context.auditTrail?.events.some((event) => event.action === "payout_created")).toBe(false);
  });
});
