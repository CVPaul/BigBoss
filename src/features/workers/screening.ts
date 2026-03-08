import type { WorkerStatus } from "@/domain";

import {
  APPROVED_MIN_HOURS_PER_WEEK,
  APPROVED_RATE_RANGE_CENTS,
  PENDING_MIN_HOURS_PER_WEEK,
  PENDING_RATE_RANGE_CENTS,
  RELEVANT_SKILL_TAGS,
} from "@/features/workers/constants";
import type { ScreeningDecision, WorkerScreeningInput, WorkerScreeningResult } from "@/features/workers/types";

const SKILL_TAG_ALIASES: Record<string, string> = {
  writer: "content_writing",
  content_writer: "content_writing",
  content_writing: "content_writing",
  blog_writer: "content_writing",
  seo_writer: "seo",
  seo_content: "seo",
  search_engine_optimization: "seo",
  editor: "editing",
  copy_editor: "editing",
  researcher: "research",
  copywriter: "copywriting",
  blogger: "blogging",
};

function decideSkillTags(skillTags: string[]): ScreeningDecision {
  const matchedSkillCount = skillTags.filter((tag) => RELEVANT_SKILL_TAGS.has(tag)).length;

  if (matchedSkillCount >= 2) {
    return {
      status: "pass",
      code: "skill_tags_match",
      detail: "The applicant matches at least two BigBoss content skill tags.",
    };
  }

  if (matchedSkillCount === 1) {
    return {
      status: "pending",
      code: "skill_tags_partial",
      detail: "The applicant matches only one relevant content skill tag.",
    };
  }

  return {
    status: "reject",
    code: "skill_tags_missing",
    detail: "The applicant does not match the minimum content skill tags for sourcing.",
  };
}

function decideRateRange(desiredRateCents: number): ScreeningDecision {
  if (
    desiredRateCents >= APPROVED_RATE_RANGE_CENTS.min &&
    desiredRateCents <= APPROVED_RATE_RANGE_CENTS.max
  ) {
    return {
      status: "pass",
      code: "rate_range_fit",
      detail: "The requested rate is inside the approved content sourcing range.",
    };
  }

  if (desiredRateCents >= PENDING_RATE_RANGE_CENTS.min && desiredRateCents <= PENDING_RATE_RANGE_CENTS.max) {
    return {
      status: "pending",
      code: "rate_range_review",
      detail: "The requested rate is viable but needs manual founder review.",
    };
  }

  return {
    status: "reject",
    code: "rate_range_outside",
    detail: "The requested rate falls outside the supported sourcing range.",
  };
}

function decideArtifactFit(sampleUrls: string[]): ScreeningDecision {
  if (sampleUrls.length >= 1) {
    return {
      status: "pass",
      code: "artifact_fit_url_samples",
      detail: "The applicant supplied URL artifacts that fit BigBoss verification scope.",
    };
  }

  return {
    status: "reject",
    code: "artifact_fit_missing",
    detail: "The applicant must supply at least one URL sample that BigBoss can verify later.",
  };
}

function decideAvailability(availabilityHoursPerWeek: number): ScreeningDecision {
  if (availabilityHoursPerWeek >= APPROVED_MIN_HOURS_PER_WEEK) {
    return {
      status: "pass",
      code: "availability_ready",
      detail: "The applicant has enough weekly availability for proactive assignment.",
    };
  }

  if (availabilityHoursPerWeek >= PENDING_MIN_HOURS_PER_WEEK) {
    return {
      status: "pending",
      code: "availability_review",
      detail: "The applicant has limited availability and should be reviewed manually.",
    };
  }

  return {
    status: "reject",
    code: "availability_too_low",
    detail: "The applicant availability is below the minimum sourcing threshold.",
  };
}

export function normalizeSkillTag(value: string) {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

  return SKILL_TAG_ALIASES[normalized] ?? normalized;
}

export function normalizeSkillTags(values: string[]) {
  return [...new Set(values.map(normalizeSkillTag).filter(Boolean))];
}

function mapApplicationToWorkerStatus(
  status: WorkerScreeningResult["applicationStatus"],
): WorkerScreeningResult["workerStatus"] {
  if (status === "approved_pool") {
    return "approved_pool";
  }

  if (status === "pending_review") {
    return "pending_review";
  }

  return "rejected";
}

export function screenWorkerApplication(input: WorkerScreeningInput): WorkerScreeningResult {
  const normalizedSkillTags = normalizeSkillTags(input.skillTags);
  const decisions = {
    skillTags: decideSkillTags(normalizedSkillTags),
    rateRange: decideRateRange(input.desiredRateCents),
    artifactFit: decideArtifactFit(input.sampleUrls),
    availability: decideAvailability(input.availabilityHoursPerWeek),
  };

  const decisionList = Object.values(decisions);

  const applicationStatus = decisionList.some((decision) => decision.status === "reject")
    ? "rejected"
    : decisionList.every((decision) => decision.status === "pass")
      ? "approved_pool"
      : "pending_review";

  return {
    applicationStatus,
    workerStatus: mapApplicationToWorkerStatus(applicationStatus),
    normalizedSkillTags,
    reasonCodes: decisionList.filter((decision) => decision.status !== "pass").map((decision) => decision.code),
    summary: decisionList.map((decision) => decision.detail).join(" "),
    decisions,
  };
}

export function canWorkerReceiveTasks(status: WorkerStatus) {
  return status === "approved_pool" || status === "active";
}

export function getTaskEligibilityLabel(status: WorkerStatus) {
  return canWorkerReceiveTasks(status) ? "Eligible for task assignment" : "Blocked until approved_pool";
}
