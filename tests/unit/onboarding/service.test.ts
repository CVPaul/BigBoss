import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { createOnboardingRepository } from "@/features/onboarding/repository";
import { createOnboardingService } from "@/features/onboarding/service";

describe("onboardingService", () => {
  async function createScopedService() {
    const directory = await mkdtemp(path.join(os.tmpdir(), "bigboss-onboarding-"));
    const repository = createOnboardingRepository(path.join(directory, "state.json"));
    const service = createOnboardingService(repository);

    return {
      directory,
      service,
    };
  }

  it("creates one company, one founder policy, and at least 3 starter tasks", async () => {
    const { directory, service } = await createScopedService();

    try {
      const state = await service.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown", "url"],
        assignmentsPaused: false,
      });

      expect(state.company?.name).toBe("Acme Indie");
      expect(state.company?.businessGoal).toContain("SEO articles");
      expect(state.founderPolicy?.dailyBudgetCapCents).toBe(20_000);
      expect(state.founderPolicy?.maxPayoutPerTaskCents).toBe(6_000);
      expect(state.tasks).toHaveLength(4);
      expect(state.tasks.every((task) => task.whyNow.length > 0)).toBe(true);
      expect(state.auditEvents.filter((event) => event.action === "task_created")).toHaveLength(4);

      const persisted = await service.getState();

      expect(persisted.company).not.toBeNull();
      expect(persisted.founderPolicy).not.toBeNull();
      expect(persisted.tasks).toHaveLength(4);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("persists founder pause mode changes", async () => {
    const { directory, service } = await createScopedService();

    try {
      await service.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown"],
        assignmentsPaused: false,
      });

      const paused = await service.setFounderPauseMode(true);
      expect(paused.founderPolicy?.assignmentsPaused).toBe(true);

      const resumed = await service.setFounderPauseMode(false);
      expect(resumed.founderPolicy?.assignmentsPaused).toBe(false);

      const persisted = await service.getState();
      expect(persisted.founderPolicy?.assignmentsPaused).toBe(false);
      expect(
        persisted.auditEvents.some((event) => event.action === "founder_pause_enabled"),
      ).toBe(true);
      expect(
        persisted.auditEvents.some((event) => event.action === "founder_pause_disabled"),
      ).toBe(true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("persists founder payout freeze mode changes", async () => {
    const { directory, service } = await createScopedService();

    try {
      await service.completeFounderOnboarding({
        companyName: "Acme Indie",
        startupGoal: "Publish 3 SEO articles this week",
        dailyBudgetCapCents: "200",
        maxPayoutPerTaskCents: "60",
        allowedArtifactTypes: ["markdown"],
        assignmentsPaused: false,
      });

      const frozen = await service.setFounderPayoutFreezeMode(true);
      expect(frozen.state.founderPolicy?.payoutsFrozen).toBe(true);

      const resumed = await service.setFounderPayoutFreezeMode(false);
      expect(resumed.state.founderPolicy?.payoutsFrozen).toBe(false);

      const persisted = await service.getState();
      expect(persisted.founderPolicy?.payoutsFrozen).toBe(false);
      expect(persisted.auditEvents.some((event) => event.action === "founder_payout_freeze_enabled")).toBe(true);
      expect(persisted.auditEvents.some((event) => event.action === "founder_payout_freeze_disabled")).toBe(true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
