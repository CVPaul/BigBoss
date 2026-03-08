import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";
import { createPlanningService, serializePlanningTask } from "@/features/planning/service";

describe("planning integration", () => {
  async function createScopedServices() {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-planning-integration-"));
    const repository = createOnboardingRepository(path.join(directory, "state.json"));

    return {
      directory,
      onboardingService: createOnboardingService(repository),
      planningService: createPlanningService(repository),
    };
  }

  it("produces serialized planning payloads with required task fields", async () => {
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

      const payload = {
        company_id: result.state.company?.id ?? null,
        startup_goal: result.state.company?.businessGoal ?? null,
        paused: result.state.founderPolicy?.assignmentsPaused ?? null,
        created_task_count: result.createdTasks.length,
        tasks: result.state.tasks.map(serializePlanningTask),
      };

      expect(payload.created_task_count).toBe(0);
      expect(payload.tasks).toHaveLength(4);
      expect(payload.tasks.every((task) => task.title.length > 0)).toBe(true);
      expect(payload.tasks.every((task) => task.why_now.length > 0)).toBe(true);
      expect(payload.tasks.every((task) => task.budget_cap > 0)).toBe(true);
      expect(payload.tasks.every((task) => task.deadline.length > 0)).toBe(true);
      expect(payload.tasks.every((task) => task.acceptance_checklist.length > 0)).toBe(true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("keeps backlog unchanged and records paused audit on skipped planning tick", async () => {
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
});
