import { createAuditEvent } from "@/lib/audit/audit-event";
import { createRuntimeId, getRuntimeTimestamp } from "@/lib/demo/deterministic";
import type { ArtifactType } from "@/domain/statuses";
import { createContentBacklog } from "@/features/planning/engine";

import { artifactTypeLabels } from "@/features/onboarding/constants";
import { fileOnboardingRepository, type OnboardingRepository } from "@/features/onboarding/repository";
import { createPrismaOnboardingRepository } from "@/features/onboarding/prisma-repository";
import { normalizeArtifactTypes, parseFounderOnboardingInput } from "@/features/onboarding/schema";
import type {
  AuditEventRecord,
  CompanyRecord,
  FounderControlMutationResult,
  FounderOnboardingInput,
  FounderOnboardingState,
  FounderPolicyRecord,
  StarterTaskRecord,
} from "@/features/onboarding/types";

function createStoredAuditEvent(args: {
  companyId: string;
  subjectType: AuditEventRecord["subjectType"];
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): AuditEventRecord {
  const event = createAuditEvent({
    actor: {
      type: "founder",
      id: "founder_1",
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
    id: createRuntimeId("audit", `${args.companyId}:${args.subjectType}:${args.subjectId}:${args.action}:${args.createdAt}`),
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

export function createStarterBacklog(input: {
  companyId: string;
  startupGoal: string;
  dailyBudgetCapCents: number;
  maxPayoutPerTaskCents: number;
  allowedArtifactTypes: ArtifactType[];
  now?: Date;
}): StarterTaskRecord[] {
  return createContentBacklog(input);
}

function resolveDefaultRepository(): OnboardingRepository {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return fileOnboardingRepository;
  }

  return createPrismaOnboardingRepository();
}

export function createOnboardingService(repository: OnboardingRepository = resolveDefaultRepository()) {
  function getRepository() {
    return repository ?? resolveDefaultRepository();
  }

  async function getState() {
    return getRepository().readState();
  }

  async function hasCompletedOnboarding() {
    const state = await getRepository().readState();
    return Boolean(state.company && state.founderPolicy);
  }

  async function completeFounderOnboarding(rawInput: unknown) {
    const currentRepository = getRepository();
    const input = parseFounderOnboardingInput(rawInput);
    const normalizedInput: FounderOnboardingInput = {
      ...input,
      allowedArtifactTypes: normalizeArtifactTypes(input.allowedArtifactTypes),
    };
    const now = getRuntimeTimestamp();
    const companyId = createRuntimeId("company", normalizedInput.companyName);

    const company: CompanyRecord = {
      id: companyId,
      createdAt: now,
      updatedAt: now,
      name: normalizedInput.companyName,
      founderName: null,
      founderEmail: null,
      businessGoal: normalizedInput.startupGoal,
    };

    const founderPolicy: FounderPolicyRecord = {
      id: createRuntimeId("policy", companyId),
      createdAt: now,
      updatedAt: now,
      companyId,
      dailyBudgetCapCents: normalizedInput.dailyBudgetCapCents,
      maxPayoutPerTaskCents: normalizedInput.maxPayoutPerTaskCents,
      assignmentsPaused: normalizedInput.assignmentsPaused,
      payoutsFrozen: false,
      allowedArtifactTypes: [...normalizedInput.allowedArtifactTypes],
    };

    const tasks = createStarterBacklog({
      companyId,
      startupGoal: normalizedInput.startupGoal,
      dailyBudgetCapCents: normalizedInput.dailyBudgetCapCents,
      maxPayoutPerTaskCents: normalizedInput.maxPayoutPerTaskCents,
      allowedArtifactTypes: normalizedInput.allowedArtifactTypes,
      now: new Date(now),
    });

    const auditEvents = [
      createStoredAuditEvent({
        companyId,
        subjectType: "company",
        subjectId: company.id,
        action: "company_created",
        payload: {
          companyName: company.name,
        },
        createdAt: now,
      }),
      createStoredAuditEvent({
        companyId,
        subjectType: "founder_policy",
        subjectId: founderPolicy.id,
        action: "founder_policy_created",
        payload: {
          dailyBudgetCapCents: founderPolicy.dailyBudgetCapCents,
          maxPayoutPerTaskCents: founderPolicy.maxPayoutPerTaskCents,
          assignmentsPaused: founderPolicy.assignmentsPaused,
          allowedArtifactTypes: founderPolicy.allowedArtifactTypes,
        },
        createdAt: now,
      }),
      createStoredAuditEvent({
        companyId,
        subjectType: "company",
        subjectId: company.id,
        action: "goal_created",
        payload: {
          startupGoal: normalizedInput.startupGoal,
        },
        createdAt: now,
      }),
      ...tasks.map((task) =>
        createStoredAuditEvent({
          companyId,
          subjectType: "task",
          subjectId: task.id,
          action: "task_created",
          payload: {
            title: task.title,
            whyNow: task.whyNow,
            expectedArtifactType: task.expectedArtifactType,
          },
          createdAt: now,
        }),
      ),
    ];

    const nextState: FounderOnboardingState = {
      version: 1,
      company,
      founderPolicy,
      tasks,
      auditEvents,
    };

    return currentRepository.writeState(nextState);
  }

  async function setFounderPauseMode(paused: boolean) {
    const currentRepository = getRepository();
    const state = await currentRepository.readState();

    if (!state.company || !state.founderPolicy) {
      throw new Error("Founder onboarding must be completed before pause mode can change.");
    }

    const now = getRuntimeTimestamp();
    const founderPolicy: FounderPolicyRecord = {
      ...state.founderPolicy,
      assignmentsPaused: paused,
      updatedAt: now,
    };

    const nextState = {
      ...state,
      founderPolicy,
      auditEvents: [
        ...state.auditEvents,
        createStoredAuditEvent({
          companyId: state.company.id,
          subjectType: "founder_policy",
          subjectId: founderPolicy.id,
          action: paused ? "founder_pause_enabled" : "founder_pause_disabled",
          payload: {
            assignmentsPaused: paused,
          },
          createdAt: now,
          }),
        ],
    };

    return currentRepository.writeState(nextState);
  }

  async function setFounderPayoutFreezeMode(frozen: boolean): Promise<FounderControlMutationResult> {
    const currentRepository = getRepository();
    const state = await currentRepository.readState();

    if (!state.company || !state.founderPolicy) {
      throw new Error("Founder onboarding must be completed before payout freeze can change.");
    }

    const now = getRuntimeTimestamp();
    const founderPolicy: FounderPolicyRecord = {
      ...state.founderPolicy,
      payoutsFrozen: frozen,
      updatedAt: now,
    };
    const persisted = await currentRepository.writeState({
      ...state,
      founderPolicy,
      auditEvents: [
        ...state.auditEvents,
        createStoredAuditEvent({
          companyId: state.company.id,
          subjectType: "founder_policy",
          subjectId: founderPolicy.id,
          action: frozen ? "founder_payout_freeze_enabled" : "founder_payout_freeze_disabled",
          payload: {
            payoutsFrozen: frozen,
          },
          createdAt: now,
        }),
      ],
    });

    return {
      state: persisted,
      changedAt: now,
    };
  }

  async function reset() {
    return getRepository().reset();
  }

  return {
    getState,
    hasCompletedOnboarding,
    completeFounderOnboarding,
    setFounderPauseMode,
    setFounderPayoutFreezeMode,
    reset,
  };
}

export const onboardingService = createOnboardingService();

export function formatUsd(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function describeArtifactType(artifactType: ArtifactType) {
  return artifactTypeLabels[artifactType];
}
