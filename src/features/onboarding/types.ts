import type { AuditActorType, AuditSubjectType } from "@/lib/audit/audit-event";
import type { ArtifactType, TaskStatus } from "@/domain/statuses";

export interface FounderOnboardingInput {
  companyName: string;
  startupGoal: string;
  dailyBudgetCapCents: number;
  maxPayoutPerTaskCents: number;
  allowedArtifactTypes: ArtifactType[];
  assignmentsPaused: boolean;
}

export interface CompanyRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  founderName: string | null;
  founderEmail: string | null;
  businessGoal: string | null;
}

export interface FounderPolicyRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  companyId: string;
  dailyBudgetCapCents: number;
  maxPayoutPerTaskCents: number;
  assignmentsPaused: boolean;
  payoutsFrozen: boolean;
  allowedArtifactTypes: ArtifactType[];
}

export interface FounderControlMutationResult {
  state: FounderOnboardingState;
  changedAt: string;
}

export interface StarterTaskRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  companyId: string;
  blockedByTaskId: string | null;
  title: string;
  whyNow: string;
  status: TaskStatus;
  expectedArtifactType: ArtifactType;
  budgetCapCents: number;
  deadline: string;
  priority: number;
  followUpAt: string | null;
  acceptanceChecklist: string[];
}

export interface AuditEventRecord {
  id: string;
  createdAt: string;
  companyId: string;
  actorType: AuditActorType;
  actorId: string;
  subjectType: AuditSubjectType;
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
}

export interface FounderOnboardingState {
  version: 1;
  company: CompanyRecord | null;
  founderPolicy: FounderPolicyRecord | null;
  tasks: StarterTaskRecord[];
  auditEvents: AuditEventRecord[];
}

export interface PersistedOnboardingState {
  company: CompanyRecord;
  founderPolicy: FounderPolicyRecord;
  tasks: StarterTaskRecord[];
  auditEvents: AuditEventRecord[];
}

export interface ValidationIssue {
  field: string;
  message: string;
}
