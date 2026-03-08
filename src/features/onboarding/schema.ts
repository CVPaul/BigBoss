import { z } from "zod";

import { artifactTypes, type ArtifactType } from "@/domain/statuses";

import type { FounderOnboardingInput, ValidationIssue } from "@/features/onboarding/types";

function toCurrencyString(value: unknown) {
  return typeof value === "number" ? value.toString() : String(value ?? "");
}

function toCents(value: string) {
  return Math.round(Number(value) * 100);
}

function moneyField(label: string) {
  return z
    .preprocess((value) => {
      const normalized = toCurrencyString(value).trim();
      return normalized.length > 0 ? normalized : undefined;
    },
    z
      .string({
        required_error: `${label} is required.`,
      })
      .regex(/^\d+(\.\d{1,2})?$/, `${label} must be a valid dollar amount.`))
    .transform(toCents)
    .refine((value) => value > 0, `${label} must be greater than $0.`);
}

const onboardingSchema = z
  .object({
    companyName: z
      .preprocess((value) => String(value ?? ""), z.string())
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, "Company name is required."),
    startupGoal: z
      .preprocess((value) => String(value ?? ""), z.string())
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, "Startup goal is required."),
    dailyBudgetCapCents: moneyField("Daily budget cap"),
    maxPayoutPerTaskCents: moneyField("Max payout per task"),
    allowedArtifactTypes: z
      .array(z.enum(artifactTypes))
      .min(1, "Choose at least one allowed artifact type."),
    assignmentsPaused: z.boolean({
      required_error: "Choose whether BigBoss starts live or paused.",
      invalid_type_error: "Choose whether BigBoss starts live or paused.",
    }),
  })
  .superRefine((input, context) => {
    if (input.maxPayoutPerTaskCents > input.dailyBudgetCapCents) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxPayoutPerTaskCents"],
        message: "Max payout per task cannot exceed the daily budget cap.",
      });
    }
  });

export class FounderOnboardingValidationError extends Error {
  constructor(readonly issues: ValidationIssue[]) {
    super("Founder onboarding validation failed.");
  }
}

export function parseFounderOnboardingInput(rawInput: unknown): FounderOnboardingInput {
  const parsed = onboardingSchema.safeParse(rawInput);

  if (!parsed.success) {
    throw new FounderOnboardingValidationError(formatOnboardingIssues(parsed.error.issues));
  }

  return parsed.data;
}

export function formatOnboardingIssues(
  issues: Array<{ path: (string | number)[]; message: string }>,
): ValidationIssue[] {
  return issues.map((issue) => ({
    field: String(issue.path[0] ?? "form"),
    message: issue.message,
  }));
}

export function normalizeArtifactTypes(artifactSelection: ArtifactType[]) {
  return [...new Set(artifactSelection)];
}
