import { validateEnv } from "@/env";

describe("validateEnv", () => {
  it("accepts the required bootstrap variables", () => {
    expect(
      validateEnv({
        DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/bigboss",
        STRIPE_SECRET_KEY: "sk_test_bootstrap",
        NODE_ENV: "test",
      }),
    ).toMatchObject({ NODE_ENV: "test" });
  });

  it("throws an explicit error when a required env var is missing", () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: undefined,
        STRIPE_SECRET_KEY: "sk_test_bootstrap",
        NODE_ENV: "development",
      }),
    ).toThrowError("Missing or invalid environment variables: DATABASE_URL");
  });
});
