export const artifactTypes = ["markdown", "url"] as const;
export type ArtifactType = (typeof artifactTypes)[number];

export const workerLanes = ["pre_vetted", "public_applicant"] as const;
export type WorkerLane = (typeof workerLanes)[number];

export const workerStatuses = [
  "applied",
  "pending_review",
  "approved_pool",
  "active",
  "suspended",
  "rejected",
] as const;
export type WorkerStatus = (typeof workerStatuses)[number];

export const applicationStatuses = [
  "submitted",
  "screening",
  "approved_pool",
  "pending_review",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof applicationStatuses)[number];

export const taskStatuses = [
  "created",
  "assigned",
  "submitted",
  "verified_passed",
  "verified_needs_rework",
  "verified_failed",
  "paid",
  "paused",
  "disputed",
  "cancelled",
] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export const assignmentStatuses = ["proposed", "accepted", "declined", "cancelled", "completed"] as const;
export type AssignmentStatus = (typeof assignmentStatuses)[number];

export const submissionStatuses = ["draft", "submitted", "needs_rework", "passed", "failed"] as const;
export type SubmissionStatus = (typeof submissionStatuses)[number];

export const verificationStatuses = ["passed", "needs_rework", "failed"] as const;
export type VerificationStatus = (typeof verificationStatuses)[number];

export const payoutStatuses = ["draft", "created", "blocked", "paid", "failed", "cancelled"] as const;
export type PayoutStatus = (typeof payoutStatuses)[number];

export const disputeStatuses = ["open", "under_review", "resolved_upheld", "resolved_rejected"] as const;
export type DisputeStatus = (typeof disputeStatuses)[number];
