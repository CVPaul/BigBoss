import { createVerificationRuleSet, verifyMarkdownSubmission, verifyUrlSubmission } from "@/features/verification";

describe("verificationService", () => {
  const checklist = [
    "Define the primary audience segment for the goal.",
    "List 3 high-intent content angles ranked by expected business leverage.",
    "Recommend the one content angle BigBoss should prioritize this week.",
  ];

  it("passes markdown that satisfies deterministic structure and keyword rules", () => {
    const rules = createVerificationRuleSet({
      expectedArtifactType: "markdown",
      acceptanceChecklist: checklist,
    });
    const content = `
# Overview

This overview defines the primary audience segment for the startup goal and explains how audience focus sharpens business leverage.

# Checklist Coverage

We list three high-intent content angles for the audience and rank each angle by business leverage.

# Primary audience

The audience is solo founders looking for SEO growth leverage.

# High intent

Angle one targets seo workflow leverage. Angle two targets content planning leverage. Angle three targets audience conversion leverage.

# Recommendation

We recommend the content angle that best supports audience trust, leverage, and weekly execution. BigBoss should prioritize this angle first.
`;

    const result = verifyMarkdownSubmission({
      artifactType: "markdown",
      content: content.repeat(2),
      rules,
      evaluatedAt: "2026-03-07T10:00:00.000Z",
    });

    expect(result.status).toBe("passed");
    expect(result.payoutEligible).toBe(true);
    expect(result.reasons).toEqual([]);
  });

  it("returns needs_rework when markdown misses required headings and checklist keywords", () => {
    const rules = createVerificationRuleSet({
      expectedArtifactType: "markdown",
      acceptanceChecklist: checklist,
    });

    const result = verifyMarkdownSubmission({
      artifactType: "markdown",
      content: "# Overview\n\nShort draft about founders without the checklist coverage section or ranked angles.",
      rules,
      evaluatedAt: "2026-03-07T10:00:00.000Z",
    });

    expect(result.status).toBe("failed");
    expect(result.payoutEligible).toBe(false);
    expect(result.reasons.map((reason) => reason.code)).toContain("content_too_short");
    expect(result.reasons.map((reason) => reason.code)).toContain("missing_required_heading");
  });

  it("fails url verification when the URL is unreachable", async () => {
    const rules = createVerificationRuleSet({
      expectedArtifactType: "url",
      acceptanceChecklist: checklist,
    });

    const result = await verifyUrlSubmission({
      artifactType: "url",
      url: "https://invalid.example.test/article",
      rules,
      evaluatedAt: "2026-03-07T10:00:00.000Z",
      fetchUrlContent: async () => ({
        reachable: false,
        statusCode: 503,
        body: "",
      }),
    });

    expect(result.status).toBe("failed");
    expect(result.reasons).toEqual([
      expect.objectContaining({
        code: "url_unreachable",
      }),
    ]);
  });
});
