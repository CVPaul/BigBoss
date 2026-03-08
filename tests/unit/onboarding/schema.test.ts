import {
  FounderOnboardingValidationError,
  parseFounderOnboardingInput,
} from "@/features/onboarding/schema";

describe("parseFounderOnboardingInput", () => {
  it("parses visible policy inputs into cents without hidden defaults", () => {
    expect(
      parseFounderOnboardingInput({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown", "url"],
        assignmentsPaused: false,
      }),
    ).toEqual({
      companyName: "Acme Indie",
      startupGoal: "Publish 3 SEO articles this week",
      dailyBudgetCapCents: 20_000,
      maxPayoutPerTaskCents: 6_000,
      allowedArtifactTypes: ["markdown", "url"],
      assignmentsPaused: false,
    });
  });

  it("blocks onboarding when the daily budget cap is missing", () => {
    expect(
      () =>
        parseFounderOnboardingInput({
          companyName: "Acme Indie",
          startupGoal: "Publish 3 SEO articles this week",
          dailyBudgetCapCents: "",
          maxPayoutPerTaskCents: "60",
          allowedArtifactTypes: ["markdown"],
          assignmentsPaused: false,
        }),
    ).toThrowError(FounderOnboardingValidationError);

    try {
      parseFounderOnboardingInput({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown"],
        assignmentsPaused: false,
      });
    } catch (error) {
      expect(error).toBeInstanceOf(FounderOnboardingValidationError);
      expect((error as FounderOnboardingValidationError).issues).toContainEqual({
        field: "dailyBudgetCapCents",
        message: "Daily budget cap is required.",
      });
    }
  });

  it("blocks onboarding when the max payout cap is missing", () => {
    try {
      parseFounderOnboardingInput({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "",
        allowedArtifactTypes: ["markdown"],
        assignmentsPaused: true,
      });
    } catch (error) {
      expect(error).toBeInstanceOf(FounderOnboardingValidationError);
      expect((error as FounderOnboardingValidationError).issues).toContainEqual({
        field: "maxPayoutPerTaskCents",
        message: "Max payout per task is required.",
      });
    }
  });
});
