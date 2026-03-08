import type { ArtifactType, VerificationStatus } from "@/domain";

export type VerificationFailureCode =
  | "artifact_type_mismatch"
  | "content_too_short"
  | "missing_required_heading"
  | "missing_required_keyword"
  | "missing_checklist_keyword"
  | "url_unreachable"
  | "url_content_too_short"
  | "url_missing_required_keyword"
  | "url_missing_checklist_keyword"
  | "max_attempts_reached";

export interface VerificationReason {
  readonly code: VerificationFailureCode;
  readonly checklistItem: string | null;
  readonly message: string;
  readonly severity: "blocking" | "rework";
  readonly metadata?: Record<string, unknown>;
}

export interface VerificationResult {
  readonly status: VerificationStatus;
  readonly reasons: VerificationReason[];
  readonly payoutEligible: boolean;
  readonly evaluatedAt: string;
}

export interface VerificationRuleSet {
  readonly expectedArtifactType: ArtifactType;
  readonly acceptanceChecklist: string[];
  readonly maxAttempts: number;
  readonly markdown: {
    readonly minimumCharacters: number;
    readonly requiredHeadings: string[];
    readonly requiredKeywords: string[];
  };
  readonly url: {
    readonly minimumCharacters: number;
    readonly requiredKeywords: string[];
    readonly timeoutMs: number;
  };
}

export interface VerifyMarkdownInput {
  readonly artifactType: ArtifactType;
  readonly content: string;
  readonly rules: VerificationRuleSet;
  readonly evaluatedAt?: string;
}

export interface VerifyUrlInput {
  readonly artifactType: ArtifactType;
  readonly url: string;
  readonly rules: VerificationRuleSet;
  readonly evaluatedAt?: string;
  readonly fetchUrlContent?: (url: string, timeoutMs: number) => Promise<{ reachable: boolean; statusCode?: number; body: string }>;
}
