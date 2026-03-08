import { createAuditEvent } from "@/lib/audit/audit-event";
import { createRuntimeId, getRuntimeNow } from "@/lib/demo/deterministic";
import { createOnboardingRepository, type OnboardingRepository } from "@/features/onboarding/repository";
import { createPrismaOnboardingRepository } from "@/features/onboarding/prisma-repository";
import type {
  AuditEventRecord,
  FounderOnboardingState,
  StarterTaskRecord,
} from "@/features/onboarding/types";

import { buildEquivalentTaskKey, createContentBacklog, isOpenPlanningTask } from "./engine";

function createId(prefix: string) {
  return createRuntimeId(prefix);
}

function createStoredAuditEvent(args: {
  actorType: AuditEventRecord["actorType"];
  actorId: string;
  companyId: string;
  subjectType: AuditEventRecord["subjectType"];
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): AuditEventRecord {
  const event = createAuditEvent({
    actor: {
      type: args.actorType,
      id: args.actorId,
    },
    subject: {
      type: args.subjectType,
      id: args.subjectId,
    },
    action: args.action,
    payload: args.payload,
    timestamp: args.createdAt,
  });

  return {
    id: createRuntimeId(
      "audit",
      `${args.companyId}:${args.actorType}:${args.actorId}:${args.subjectType}:${args.subjectId}:${args.action}:${args.createdAt}`,
    ),
    createdAt: event.timestamp,
    companyId: args.companyId,
    actorType: event.actor.type,
    actorId: event.actor.id,
    subjectType: event.subject.type,
    subjectId: event.subject.id,
    action: event.action,
    payload: { ...event.payload },
  };
}

function resolveDefaultRepository(): OnboardingRepository {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return createOnboardingRepository(process.env.BIGBOSS_ONBOARDING_STATE_PATH);
  }

  return createPrismaOnboardingRepository();
}

function ensureConfiguredState(state: FounderOnboardingState) {
  if (!state.company || !state.founderPolicy) {
    throw new Error("Founder onboarding must be completed before planning can run.");
  }

  if (!state.company.businessGoal?.trim()) {
    throw new Error("Founder goal is required before planning can run.");
  }

  return {
    company: state.company,
    founderPolicy: state.founderPolicy,
  };
}

function isArchivedGoal(state: FounderOnboardingState, goal: string) {
  return state.auditEvents.some(
    (event) => event.action === "goal_archived" && String(event.payload.startupGoal ?? "").trim() === goal.trim(),
  );
}

function serializeCreatedTaskEvents(companyId: string, createdAt: string, tasks: StarterTaskRecord[]) {
  return tasks.map((task) =>
    createStoredAuditEvent({
      actorType: "system",
      actorId: "bigboss",
      companyId,
      subjectType: "task",
      subjectId: task.id,
      action: "task_created",
      payload: {
        title: task.title,
        whyNow: task.whyNow,
        expectedArtifactType: task.expectedArtifactType,
      },
      createdAt,
    }),
  );
}

function mergeBacklog(state: FounderOnboardingState, plannedTasks: StarterTaskRecord[]) {
  const openTaskKeys = new Map<string, StarterTaskRecord>();

  for (const task of state.tasks) {
    if (isOpenPlanningTask(task.status)) {
      openTaskKeys.set(buildEquivalentTaskKey(task), task);
    }
  }

  const createdTasks: StarterTaskRecord[] = [];
  const skippedEquivalentTaskIds: string[] = [];

  for (const task of plannedTasks) {
    const key = buildEquivalentTaskKey(task);
    const existingTask = openTaskKeys.get(key);

    if (existingTask) {
      skippedEquivalentTaskIds.push(existingTask.id);
      continue;
    }

    openTaskKeys.set(key, task);
    createdTasks.push(task);
  }

  return {
    createdTasks,
    skippedEquivalentTaskIds,
    tasks: [...state.tasks, ...createdTasks],
  };
}

export interface SerializedPlanningTask {
  id: string;
  title: string;
  why_now: string;
  expected_artifact_type: StarterTaskRecord["expectedArtifactType"];
  budget_cap: number;
  deadline: string;
  priority: number;
  acceptance_checklist: string[];
  status: StarterTaskRecord["status"];
}

export function serializePlanningTask(task: StarterTaskRecord): SerializedPlanningTask {
  return {
    id: task.id,
    title: task.title,
    why_now: task.whyNow,
    expected_artifact_type: task.expectedArtifactType,
    budget_cap: task.budgetCapCents,
    deadline: task.deadline,
    priority: task.priority,
    acceptance_checklist: [...task.acceptanceChecklist],
    status: task.status,
  };
}

export function createPlanningService(repository: OnboardingRepository = resolveDefaultRepository()) {
  async function planFromCurrentGoal(options?: {
    startupGoal?: string;
    now?: Date;
    actorType?: AuditEventRecord["actorType"];
    actorId?: string;
    trigger?: "goal_created" | "goal_updated" | "planning_tick" | "manual_refresh";
  }) {
    const state = await repository.readState();
    const { company, founderPolicy } = ensureConfiguredState(state);

    const goal = options?.startupGoal?.trim() || company.businessGoal!.trim();
    const now = getRuntimeNow(options?.now);
    const timestamp = now.toISOString();
    const trigger = options?.trigger ?? "manual_refresh";
    const actorType = options?.actorType ?? "system";
    const actorId = options?.actorId ?? "bigboss";

    if (isArchivedGoal(state, goal)) {
      const nextState: FounderOnboardingState = {
        ...state,
        auditEvents: [
          ...state.auditEvents,
          createStoredAuditEvent({
            actorType,
            actorId,
            companyId: company.id,
            subjectType: "company",
            subjectId: company.id,
            action: "planning_skipped_goal_archived",
            payload: {
              trigger,
              startupGoal: goal,
            },
            createdAt: timestamp,
          }),
        ],
      };
      const persisted = await repository.writeState(nextState);

      return {
        state: persisted,
        createdTasks: [] as StarterTaskRecord[],
        skippedEquivalentTaskIds: [] as string[],
        status: "skipped_goal_archived" as const,
      };
    }

    const plannedTasks = createContentBacklog({
      companyId: company.id,
      startupGoal: goal,
      dailyBudgetCapCents: founderPolicy.dailyBudgetCapCents,
      maxPayoutPerTaskCents: founderPolicy.maxPayoutPerTaskCents,
      allowedArtifactTypes: founderPolicy.allowedArtifactTypes,
      now,
    });

    const merged = mergeBacklog(state, plannedTasks);
    const businessGoalChanged = goal !== (company.businessGoal ?? "");

    const nextState: FounderOnboardingState = {
      ...state,
      company: {
        ...company,
        businessGoal: goal,
        updatedAt: timestamp,
      },
      tasks: merged.tasks,
      auditEvents: [
        ...state.auditEvents,
        ...(businessGoalChanged
          ? [
              createStoredAuditEvent({
                actorType,
                actorId,
                companyId: company.id,
                subjectType: "company",
                subjectId: company.id,
                action: "goal_updated",
                payload: {
                  startupGoal: goal,
                },
                createdAt: timestamp,
              }),
            ]
          : []),
        createStoredAuditEvent({
          actorType,
          actorId,
          companyId: company.id,
          subjectType: "company",
          subjectId: company.id,
          action: "planning_backlog_refreshed",
          payload: {
            trigger,
            startupGoal: goal,
            createdTaskCount: merged.createdTasks.length,
            skippedEquivalentTaskIds: merged.skippedEquivalentTaskIds,
          },
          createdAt: timestamp,
        }),
        ...serializeCreatedTaskEvents(company.id, timestamp, merged.createdTasks),
      ],
    };

    const persisted = await repository.writeState(nextState);

    return {
      state: persisted,
      createdTasks: merged.createdTasks,
      skippedEquivalentTaskIds: merged.skippedEquivalentTaskIds,
      status: "refreshed" as const,
    };
  }

  async function runPlanningTick(options?: { now?: Date }) {
    const state = await repository.readState();
    const { company, founderPolicy } = ensureConfiguredState(state);
    const now = getRuntimeNow(options?.now);
    const timestamp = now.toISOString();

    if (isArchivedGoal(state, company.businessGoal!.trim())) {
      const nextState: FounderOnboardingState = {
        ...state,
        auditEvents: [
          ...state.auditEvents,
          createStoredAuditEvent({
            actorType: "system",
            actorId: "bigboss",
            companyId: company.id,
            subjectType: "company",
            subjectId: company.id,
            action: "planning_skipped_goal_archived",
            payload: {
              startupGoal: company.businessGoal,
              trigger: "planning_tick",
            },
            createdAt: timestamp,
          }),
        ],
      };
      const persisted = await repository.writeState(nextState);

      return {
        state: persisted,
        createdTasks: [] as StarterTaskRecord[],
        skippedEquivalentTaskIds: [] as string[],
        status: "skipped_goal_archived" as const,
      };
    }

    if (founderPolicy.assignmentsPaused) {
      const nextState: FounderOnboardingState = {
        ...state,
        auditEvents: [
          ...state.auditEvents,
          createStoredAuditEvent({
            actorType: "system",
            actorId: "bigboss",
            companyId: company.id,
            subjectType: "founder_policy",
            subjectId: founderPolicy.id,
            action: "planning_skipped_paused",
            payload: {
              assignmentsPaused: true,
            },
            createdAt: timestamp,
          }),
        ],
      };

      const persisted = await repository.writeState(nextState);

      return {
        state: persisted,
        createdTasks: [] as StarterTaskRecord[],
        skippedEquivalentTaskIds: [] as string[],
        status: "skipped_paused" as const,
      };
    }

    return planFromCurrentGoal({
      now,
      actorType: "system",
      actorId: "bigboss",
      trigger: "planning_tick",
    });
  }

  return {
    planFromCurrentGoal,
    runPlanningTick,
  };
}

export const planningService = createPlanningService();
