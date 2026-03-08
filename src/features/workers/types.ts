import type { ApplicationStatus, WorkerLane, WorkerStatus } from "@/domain";

export interface ScreeningDecision {
  readonly status: "pass" | "pending" | "reject";
  readonly code: string;
  readonly detail: string;
}

export interface WorkerScreeningInput {
  readonly skillTags: string[];
  readonly sampleUrls: string[];
  readonly desiredRateCents: number;
  readonly availabilityHoursPerWeek: number;
}

export interface WorkerScreeningResult {
  readonly applicationStatus: Extract<ApplicationStatus, "approved_pool" | "pending_review" | "rejected">;
  readonly workerStatus: Extract<WorkerStatus, "approved_pool" | "pending_review" | "rejected">;
  readonly normalizedSkillTags: string[];
  readonly reasonCodes: string[];
  readonly summary: string;
  readonly decisions: {
    readonly skillTags: ScreeningDecision;
    readonly rateRange: ScreeningDecision;
    readonly artifactFit: ScreeningDecision;
    readonly availability: ScreeningDecision;
  };
}

export interface PublicApplicationInput {
  readonly applicantName: string;
  readonly applicantEmail: string;
  readonly profileSummary: string;
  readonly skillTags: string[];
  readonly sampleUrls: string[];
  readonly desiredRateCents: number;
  readonly availabilityHoursPerWeek: number;
}

export interface PreVettedWorkerInput {
  readonly displayName: string;
  readonly email: string;
  readonly skillTags: string[];
  readonly sampleUrls: string[];
  readonly rateCents: number;
  readonly availabilityHoursPerWeek: number;
  readonly status: Extract<WorkerStatus, "approved_pool" | "active" | "suspended" | "rejected">;
  readonly stripeAccountId?: string | null;
}

export interface WorkerDirectoryEntry {
  readonly id: string;
  readonly lane: WorkerLane;
  readonly status: WorkerStatus;
  readonly displayName: string;
  readonly email: string;
  readonly skillTags: string[];
  readonly sampleUrls: string[];
  readonly rateCents: number;
  readonly availability: string | null;
  readonly stripeAccountId: string | null;
  readonly payoutConnected: boolean;
  readonly payoutReady: boolean;
  readonly canReceiveTasks: boolean;
  readonly createdAt: string;
}

export interface WorkerApplicationEntry {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly applicantName: string;
  readonly applicantEmail: string;
  readonly skillTags: string[];
  readonly sampleUrls: string[];
  readonly desiredRateCents: number;
  readonly notes: string | null;
  readonly workerId: string | null;
  readonly workerStatus: WorkerStatus | null;
  readonly canReceiveTasks: boolean;
  readonly createdAt: string;
}

export interface WorkerSourcingAuditEventRecord {
  readonly id: string;
  readonly createdAt: string;
  readonly actorType: "system" | "founder" | "worker";
  readonly actorId: string;
  readonly subjectType: "worker" | "application" | "company" | "founder_policy";
  readonly subjectId: string;
  readonly action: string;
  readonly payload: Record<string, unknown>;
}

export interface WorkerSourcingSnapshot {
  readonly companyId: string;
  readonly workers: WorkerDirectoryEntry[];
  readonly applications: WorkerApplicationEntry[];
}
