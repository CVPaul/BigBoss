import { createTaskSnapshot } from "@/domain/task";
import type { ArtifactType, TaskStatus } from "@/domain/statuses";
import { createRuntimeId } from "@/lib/demo/deterministic";
import { normalizeArtifactTypes } from "@/features/onboarding/schema";
import type { StarterTaskRecord } from "@/features/onboarding/types";

const closedTaskStatuses: TaskStatus[] = ["paid", "cancelled", "verified_failed"];

function createId(prefix: string) {
  return createRuntimeId(prefix);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString();
}

function allocateBudgets(totalBudgetCapCents: number, maxPayoutPerTaskCents: number) {
  const weights = [0.2, 0.34, 0.18, 0.28] as const;
  const plannedTotal = Math.min(totalBudgetCapCents, maxPayoutPerTaskCents * weights.length);

  let remaining = plannedTotal;

  return weights.map((weight, index) => {
    if (index === weights.length - 1) {
      return Math.max(1, Math.min(maxPayoutPerTaskCents, remaining));
    }

    const allocated = Math.max(
      1,
      Math.min(maxPayoutPerTaskCents, Math.round(plannedTotal * weight)),
    );

    remaining -= allocated;
    return allocated;
  });
}

function normalizeText(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

export function buildEquivalentTaskKey(task: Pick<StarterTaskRecord, "title" | "expectedArtifactType">) {
  return `${normalizeText(task.title)}::${task.expectedArtifactType}`;
}

export function isOpenPlanningTask(status: TaskStatus) {
  return !closedTaskStatuses.includes(status);
}

export function createContentBacklog(input: {
  companyId: string;
  startupGoal: string;
  dailyBudgetCapCents: number;
  maxPayoutPerTaskCents: number;
  allowedArtifactTypes: ArtifactType[];
  now?: Date;
}): StarterTaskRecord[] {
  const now = input.now ?? new Date();
  const createdAt = now.toISOString();
  const artifactCycle = normalizeArtifactTypes(input.allowedArtifactTypes);
  const budgets = allocateBudgets(input.dailyBudgetCapCents, input.maxPayoutPerTaskCents);
  const goal = input.startupGoal.trim().replace(/\.$/, "");

  const taskBlueprints = [
    {
      title: `Audience brief for ${goal}`,
      whyNow:
        "A content-led startup compounds only when the next week starts with a sharp audience and search-intent target.",
      budgetCapCents: budgets[0],
      deadline: addDays(now, 1),
      priority: 4,
      acceptanceChecklist: [
        `Define the primary audience segment for “${goal}”.`,
        "List 3 high-intent content angles ranked by expected business leverage.",
        "Recommend the one content angle BigBoss should prioritize this week.",
      ],
    },
    {
      title: `Flagship article draft for ${goal}`,
      whyNow:
        "The startup needs one cornerstone content asset fast so future distribution and conversion work points at something publishable.",
      budgetCapCents: budgets[1],
      deadline: addDays(now, 3),
      priority: 3,
      acceptanceChecklist: [
        "Write a publishable draft with a concrete headline and at least 3 subheads.",
        `Tie the article directly back to the founder goal “${goal}”.`,
        "End with one clear reader action or conversion step.",
      ],
    },
    {
      title: `Repurposing snippets pack for ${goal}`,
      whyNow:
        "Once the flagship draft exists, BigBoss can multiply reach within the same week by turning it into lighter-weight content assets.",
      budgetCapCents: budgets[2],
      deadline: addDays(now, 5),
      priority: 2,
      acceptanceChecklist: [
        "Create 5 short-form content snippets derived from the flagship topic.",
        "Include one hook and one CTA for each snippet.",
        "Label where each snippet should be used first (social, newsletter, community, or site).",
      ],
    },
    {
      title: `Distribution follow-up plan for ${goal}`,
      whyNow:
        "Content does not become growth until there is a concrete publishing and promotion sequence for the next 48 hours.",
      budgetCapCents: budgets[3],
      deadline: addDays(now, 7),
      priority: 1,
      acceptanceChecklist: [
        "List 5 distribution channels or communities relevant to the content goal.",
        "Explain why each channel matches the target audience and business objective.",
        "Recommend the first promotion move BigBoss should take in the next 48 hours.",
      ],
    },
  ];

  return taskBlueprints.map((blueprint, index) => {
      const snapshot = createTaskSnapshot({
      id: createRuntimeId("task", `${input.companyId}:${index}:${blueprint.title}`),
      title: blueprint.title,
      whyNow: blueprint.whyNow,
      expectedArtifactType: artifactCycle[index % artifactCycle.length],
      budgetCapCents: blueprint.budgetCapCents,
      deadline: blueprint.deadline,
      priority: blueprint.priority,
      acceptanceChecklist: blueprint.acceptanceChecklist,
    });

    return {
      id: snapshot.id,
      createdAt,
      updatedAt: createdAt,
      companyId: input.companyId,
      blockedByTaskId: null,
      title: snapshot.title,
      whyNow: snapshot.whyNow,
      status: snapshot.status,
      expectedArtifactType: snapshot.expectedArtifactType,
      budgetCapCents: snapshot.budgetCapCents,
      deadline: snapshot.deadline,
      priority: snapshot.priority,
      followUpAt: null,
      acceptanceChecklist: [...snapshot.acceptanceChecklist],
    } satisfies StarterTaskRecord;
  });
}
