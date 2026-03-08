import { buildEquivalentTaskKey, createContentBacklog, isOpenPlanningTask } from "@/features/planning/engine";

describe("planning engine", () => {
  it("creates a 7-day content-only backlog with required task fields", () => {
    const tasks = createContentBacklog({
      companyId: "company_1",
      startupGoal: "Publish 3 SEO articles this week",
      dailyBudgetCapCents: 20_000,
      maxPayoutPerTaskCents: 6_000,
      allowedArtifactTypes: ["markdown", "url"],
      now: new Date("2026-03-01T12:00:00.000Z"),
    });

    expect(tasks).toHaveLength(4);
    expect(tasks.every((task) => task.title.toLowerCase().includes("seo") || task.title.toLowerCase().includes("publish"))).toBe(true);

    for (const task of tasks) {
      expect(task.whyNow.trim().length).toBeGreaterThan(0);
      expect(task.acceptanceChecklist.length).toBeGreaterThan(0);
      expect(task.acceptanceChecklist.every((item) => item.trim().length > 0)).toBe(true);
      expect(task.budgetCapCents).toBeGreaterThan(0);
      expect(new Date(task.deadline).getTime()).toBeLessThanOrEqual(new Date("2026-03-08T12:00:00.000Z").getTime());
      expect(["markdown", "url"]).toContain(task.expectedArtifactType);
    }
  });

  it("derives equivalent task keys from normalized title and artifact type", () => {
    expect(
      buildEquivalentTaskKey({
        title: "  Flagship article draft for Goal!!! ",
        expectedArtifactType: "markdown",
      }),
    ).toBe("flagship article draft for goal::markdown");
  });

  it("treats active planning states as open but excludes closed states", () => {
    expect(isOpenPlanningTask("created")).toBe(true);
    expect(isOpenPlanningTask("assigned")).toBe(true);
    expect(isOpenPlanningTask("paid")).toBe(false);
    expect(isOpenPlanningTask("cancelled")).toBe(false);
    expect(isOpenPlanningTask("verified_failed")).toBe(false);
  });
});
