import { DomainTransitionError, createSubmissionSnapshot, transitionSubmission } from "@/domain";

import { createTransitionContext } from "./helpers";

describe("submissionStateMachine", () => {
  it("allows submitted -> needs_rework -> submitted -> passed and increments attempts on resubmission", () => {
    const submission = createSubmissionSnapshot({
      id: "submission_123",
      taskId: "task_123",
      workerId: "worker_123",
      artifactType: "markdown",
      attemptNumber: 1,
      status: "submitted",
    });

    const needsRework = transitionSubmission(submission, "needs_rework", createTransitionContext());
    const resubmitted = transitionSubmission(needsRework.snapshot, "submitted", {
      ...createTransitionContext(),
      auditTrail: needsRework.auditTrail,
    });
    const passed = transitionSubmission(resubmitted.snapshot, "passed", {
      ...createTransitionContext(),
      auditTrail: resubmitted.auditTrail,
    });

    expect(resubmitted.snapshot.attemptNumber).toBe(2);
    expect(passed.snapshot.status).toBe("passed");
    expect(passed.auditTrail.events.map((event) => event.action)).toEqual([
      "submission_needs_rework",
      "submission_received",
      "submission_passed",
    ]);
  });

  it("rejects draft -> passed", () => {
    const submission = createSubmissionSnapshot({
      id: "submission_456",
      taskId: "task_456",
      workerId: "worker_456",
      artifactType: "url",
      attemptNumber: 1,
      status: "draft",
    });

    expect(() => transitionSubmission(submission, "passed", createTransitionContext())).toThrowError(
      new DomainTransitionError("submission", "draft", "passed"),
    );
  });
});
