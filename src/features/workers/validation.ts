import { z } from "zod";

const commaSeparatedListSchema = z
  .string()
  .transform((value) => value.split(/[\n,]/).map((entry) => entry.trim()).filter(Boolean));

const optionalCommaSeparatedListSchema = z
  .string()
  .optional()
  .default("")
  .transform((value) => value.split(/[\n,]/).map((entry) => entry.trim()).filter(Boolean));

const centsFromUsdSchema = z.coerce
  .number({ invalid_type_error: "Rate must be a number." })
  .positive("Rate must be greater than 0.")
  .max(500, "Rate must be less than or equal to 500 USD/hour.")
  .transform((value) => Math.round(value * 100));

const availabilitySchema = z.coerce
  .number({ invalid_type_error: "Availability must be a number." })
  .int("Availability must be a whole number of hours.")
  .min(1, "Availability must be at least 1 hour per week.")
  .max(80, "Availability must be 80 hours per week or less.");

export const publicApplicationSchema = z.object({
  applicantName: z.string().trim().min(2, "Name is required."),
  applicantEmail: z.string().trim().email("Enter a valid email address."),
  profileSummary: z.string().trim().min(20, "Profile summary must be at least 20 characters."),
  skillTagsText: commaSeparatedListSchema.refine((value) => value.length >= 1, {
    message: "Add at least one skill tag.",
  }),
  sampleUrlsText: commaSeparatedListSchema
    .refine((value) => value.length >= 1, {
      message: "Add at least one sample URL.",
    })
    .refine((value) => value.every((entry) => z.string().url().safeParse(entry).success), {
      message: "Every sample link must be a valid URL.",
    }),
  desiredRateUsd: centsFromUsdSchema,
  availabilityHoursPerWeek: availabilitySchema,
});

export const preVettedWorkerSchema = z.object({
  displayName: z.string().trim().min(2, "Display name is required."),
  email: z.string().trim().email("Enter a valid email address."),
  skillTagsText: commaSeparatedListSchema.refine((value) => value.length >= 1, {
    message: "Add at least one skill tag.",
  }),
  sampleUrlsText: optionalCommaSeparatedListSchema.refine(
    (value) => value.every((entry) => z.string().url().safeParse(entry).success),
    {
      message: "Every sample link must be a valid URL.",
    },
  ),
  rateUsd: centsFromUsdSchema,
  availabilityHoursPerWeek: availabilitySchema,
  status: z.enum(["approved_pool", "active", "suspended", "rejected"]),
  stripeAccountId: z
    .string()
    .trim()
    .optional()
    .transform((value) => {
      if (!value) {
        return null;
      }

      return value;
    })
    .refine((value) => value === null || /^acct_[a-zA-Z0-9_]+$/.test(value), {
      message: "Stripe account id must look like acct_1234.",
    }),
});

export function flattenZodError(error: z.ZodError) {
  return error.issues.map((issue) => issue.message).join(" ");
}
