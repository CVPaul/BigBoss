import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createFounderService } from "@/features/founder";
import { createPlanningService } from "@/features/planning/service";

describe("planningService", () => {
  async function createScopedServices() {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-planning-"));
    const repository = createOnboardingRepository(path.join(directory, "state.json"));

    return {
      directory,
      founderService: createFounderService({ onboardingRepository: repository }),
      onboardingService: createOnboardingService(repository),
      planningService: createPlanningService(repository),
    };
  }

  it("refreshes a founder goal into content-domain tasks without duplicating equivalent open tasks", async () => {
    const { directory, onboardingService, planningService } = await createScopedServices();

    try {
      await onboardingService.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown", "url"],
        assignmentsPaused: false,
      });

      const result = await planningService.planFromCurrentGoal({
        startupGoal: "Publish 3 SEO articles this week",
        now: new Date("2026-03-01T10:00:00.000Z"),
        actorType: "founder",
        actorId: "founder_1",
        trigger: "goal_updated",
      });

      expect(result.createdTasks).toHaveLength(0);
      expect(result.skippedEquivalentTaskIds).toHaveLength(4);
      expect(result.state.tasks).toHaveLength(4);
      expect(result.state.tasks.every((task) => task.whyNow.trim().length > 0)).toBe(true);
      expect(result.state.tasks.every((task) => task.acceptanceChecklist.length > 0)).toBe(true);
      expect(result.state.tasks.every((task) => task.title.match(/audience|article|snippet|distribution/i))).toBe(true);
      expect(
        result.state.auditEvents.some(
          (event) =>
            event.action === "planning_backlog_refreshed" &&
            Array.isArray(event.payload.skippedEquivalentTaskIds),
        ),
      ).toBe(true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("skips planning ticks while founder pause mode is enabled", async () => {
    const { directory, onboardingService, planningService } = await createScopedServices();

    try {
      await onboardingService.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown"],
        assignmentsPaused: false,
      });
      await onboardingService.setFounderPauseMode(true);

      const before = await onboardingService.getState();
      const result = await planningService.runPlanningTick({
        now: new Date("2026-03-02T10:00:00.000Z"),
      });

      expect(result.status).toBe("skipped_paused");
      expect(result.createdTasks).toHaveLength(0);
      expect(result.state.tasks).toHaveLength(before.tasks.length);
      expect(result.state.auditEvents.at(-1)?.action).toBe("planning_skipped_paused");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("skips planning ticks when the current goal has been archived", async () => {
    const { directory, founderService, onboardingService, planningService } = await createScopedServices();

    try {
      await onboardingService.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown"],
        assignmentsPaused: false,
      });

      await founderService.archiveCurrentGoal();

      const result = await planningService.runPlanningTick({
        now: new Date("2026-03-02T10:00:00.000Z"),
      });

      expect(result.status).toBe("skipped_goal_archived");
      expect(result.createdTasks).toHaveLength(0);
      expect(result.state.auditEvents.at(-1)?.action).toBe("planning_skipped_goal_archived");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
