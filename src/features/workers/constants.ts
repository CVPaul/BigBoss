export const SINGLE_TENANT_COMPANY_ID = "bigboss-single-company";
export const SINGLE_TENANT_POLICY_ID = "bigboss-single-policy";

export const DEFAULT_COMPANY_NAME = "BigBoss Studio";

export const RELEVANT_SKILL_TAGS = new Set([
  "content_writing",
  "seo",
  "editing",
  "research",
  "copywriting",
  "blogging",
]);

export const APPROVED_RATE_RANGE_CENTS = {
  min: 2_500,
  max: 9_000,
} as const;

export const PENDING_RATE_RANGE_CENTS = {
  min: 1_800,
  max: 12_000,
} as const;

export const APPROVED_MIN_HOURS_PER_WEEK = 10;
export const PENDING_MIN_HOURS_PER_WEEK = 5;
