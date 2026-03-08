import { publicApplicationSchema } from "@/features/workers";

describe("public application validation", () => {
  it("blocks missing sample urls", () => {
    const result = publicApplicationSchema.safeParse({
      applicantName: "Taylor Writer",
      applicantEmail: "taylor@example.com",
      profileSummary: "I write clear SEO blog posts for SaaS teams.",
      skillTagsText: "content writer, seo",
      sampleUrlsText: "",
      desiredRateUsd: 40,
      availabilityHoursPerWeek: 12,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Add at least one sample URL.");
    }
  });

  it("parses a valid inbound application payload", () => {
    const result = publicApplicationSchema.safeParse({
      applicantName: "Taylor Writer",
      applicantEmail: "taylor@example.com",
      profileSummary: "I write clear SEO blog posts for SaaS teams and publish on deadline.",
      skillTagsText: "content writer, seo",
      sampleUrlsText: "https://example.com/article",
      desiredRateUsd: 40,
      availabilityHoursPerWeek: 12,
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.skillTagsText).toEqual(["content writer", "seo"]);
      expect(result.data.sampleUrlsText).toEqual(["https://example.com/article"]);
      expect(result.data.desiredRateUsd).toBe(4_000);
    }
  });
});
