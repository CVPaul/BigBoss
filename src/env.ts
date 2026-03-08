import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  STRIPE_SECRET_KEY: z.string().min(1),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export function validateEnv(rawEnv: NodeJS.ProcessEnv = process.env) {
  const parsed = envSchema.safeParse({
    DATABASE_URL: rawEnv.DATABASE_URL,
    STRIPE_SECRET_KEY: rawEnv.STRIPE_SECRET_KEY,
    NODE_ENV: rawEnv.NODE_ENV,
  });

  if (!parsed.success) {
    const missingOrInvalid = parsed.error.issues
      .map((issue) => issue.path.join("."))
      .filter(Boolean)
      .join(", ");

    throw new Error(`Missing or invalid environment variables: ${missingOrInvalid}`);
  }

  return parsed.data;
}

export const env = validateEnv();
