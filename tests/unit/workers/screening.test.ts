import { canWorkerReceiveTasks, getTaskEligibilityLabel, normalizeSkillTags, screenWorkerApplication } from "@/features/workers";

describe("worker screening", () => {
  it("approves content applicants that fit all deterministic checks", () => {
    const result = screenWorkerApplication({
      skillTags: ["Content Writer", "SEO"],
      sampleUrls: ["https://example.com/article"],
      desiredRateCents: 4_500,
      availabilityHoursPerWeek: 15,
    });

    expect(result.applicationStatus).toBe("approved_pool");
    expect(result.workerStatus).toBe("approved_pool");
    expect(result.reasonCodes).toEqual([]);
  });

  it("sends partial fits to pending review", () => {
    const result = screenWorkerApplication({
      skillTags: ["writer"],
      sampleUrls: ["https://example.com/portfolio"],
      desiredRateCents: 10_500,
      availabilityHoursPerWeek: 8,
    });

    expect(result.applicationStatus).toBe("pending_review");
    expect(result.reasonCodes).toEqual(expect.arrayContaining(["skill_tags_partial", "rate_range_review", "availability_review"]));
  });

  it("rejects applicants outside the sourcing guardrails", () => {
    const result = screenWorkerApplication({
      skillTags: ["video"],
      sampleUrls: ["https://example.com/work"],
      desiredRateCents: 15_000,
      availabilityHoursPerWeek: 2,
    });

    expect(result.applicationStatus).toBe("rejected");
    expect(result.reasonCodes).toEqual(
      expect.arrayContaining(["skill_tags_missing", "rate_range_outside", "availability_too_low"]),
    );
  });

  it("normalizes worker skill tags and blocks unapproved workers from tasks", () => {
    expect(normalizeSkillTags(["Content Writer", "content-writing", "SEO writer"]))
      .toEqual(["content_writing", "seo"]);
    expect(canWorkerReceiveTasks("pending_review")).toBe(false);
    expect(canWorkerReceiveTasks("approved_pool")).toBe(true);
    expect(getTaskEligibilityLabel("rejected")).toBe("Blocked until approved_pool");
  });
});
