import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import type { FounderOnboardingState } from "@/features/onboarding/types";
import type { OnboardingRepository } from "@/features/onboarding/repository";

const defaultState: FounderOnboardingState = {
  version: 1,
  company: null,
  founderPolicy: null,
  tasks: [],
  auditEvents: [],
};

const db = prisma as any;
type TransactionClient = any;

function cloneState(state: FounderOnboardingState) {
  return JSON.parse(JSON.stringify(state)) as FounderOnboardingState;
}

function asJson(value: Record<string, unknown> | string[]) {
  return value as Prisma.InputJsonValue;
}

function parseChecklist(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

function parsePayload(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function createPrismaOnboardingRepository(): OnboardingRepository {
  async function readState(): Promise<FounderOnboardingState> {
    const company = await db.company.findFirst({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        founderPolicy: true,
        tasks: {
          orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        },
        auditEvents: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!company) {
      return cloneState(defaultState);
    }

    return {
      version: 1,
      company: {
        id: company.id,
        createdAt: company.createdAt.toISOString(),
        updatedAt: company.updatedAt.toISOString(),
        name: company.name,
        founderName: company.founderName,
        founderEmail: company.founderEmail,
        businessGoal: company.businessGoal,
      },
      founderPolicy: company.founderPolicy
        ? {
            id: company.founderPolicy.id,
            createdAt: company.founderPolicy.createdAt.toISOString(),
            updatedAt: company.founderPolicy.updatedAt.toISOString(),
            companyId: company.founderPolicy.companyId,
            dailyBudgetCapCents: company.founderPolicy.dailyBudgetCapCents,
            maxPayoutPerTaskCents: company.founderPolicy.maxPayoutPerTaskCents,
            assignmentsPaused: company.founderPolicy.assignmentsPaused,
            payoutsFrozen: company.founderPolicy.payoutsFrozen,
            allowedArtifactTypes: company.founderPolicy.allowedArtifactTypes,
          }
        : null,
      tasks: company.tasks.map((task: any) => ({
        id: task.id,
        createdAt: task.createdAt.toISOString(),
        updatedAt: task.updatedAt.toISOString(),
        companyId: task.companyId,
        blockedByTaskId: task.blockedByTaskId,
        title: task.title,
        whyNow: task.whyNow,
        status: task.status,
        expectedArtifactType: task.expectedArtifactType,
        budgetCapCents: task.budgetCapCents,
        deadline: task.deadline.toISOString(),
        priority: task.priority,
        followUpAt: task.followUpAt?.toISOString() ?? null,
        acceptanceChecklist: parseChecklist(task.acceptanceChecklist),
      })),
      auditEvents: company.auditEvents.map((event: any) => ({
        id: event.id,
        createdAt: event.createdAt.toISOString(),
        companyId: event.companyId,
        actorType: event.actorType,
        actorId: event.actorId,
        subjectType: event.subjectType,
        subjectId: event.subjectId,
        action: event.action,
        payload: parsePayload(event.payload),
      })),
    };
  }

  async function writeState(state: FounderOnboardingState): Promise<FounderOnboardingState> {
    await db.$transaction(async (tx: TransactionClient) => {
      await tx.auditEvent.deleteMany({});
      await tx.task.deleteMany({});
      await tx.founderPolicy.deleteMany({});
      await tx.company.deleteMany({});

      if (!state.company || !state.founderPolicy) {
        return;
      }

      await tx.company.create({
        data: {
          id: state.company.id,
          createdAt: new Date(state.company.createdAt),
          updatedAt: new Date(state.company.updatedAt),
          name: state.company.name,
          founderName: state.company.founderName,
          founderEmail: state.company.founderEmail,
          businessGoal: state.company.businessGoal,
        },
      });

      await tx.founderPolicy.create({
        data: {
          id: state.founderPolicy.id,
          createdAt: new Date(state.founderPolicy.createdAt),
          updatedAt: new Date(state.founderPolicy.updatedAt),
          companyId: state.founderPolicy.companyId,
          dailyBudgetCapCents: state.founderPolicy.dailyBudgetCapCents,
          maxPayoutPerTaskCents: state.founderPolicy.maxPayoutPerTaskCents,
          assignmentsPaused: state.founderPolicy.assignmentsPaused,
          payoutsFrozen: state.founderPolicy.payoutsFrozen,
          allowedArtifactTypes: state.founderPolicy.allowedArtifactTypes,
        },
      });

      await Promise.all(
        state.tasks.map((task) =>
          tx.task.create({
            data: {
              id: task.id,
              createdAt: new Date(task.createdAt),
              updatedAt: new Date(task.updatedAt),
              companyId: task.companyId,
              blockedByTaskId: task.blockedByTaskId,
              title: task.title,
              whyNow: task.whyNow,
              status: task.status,
              expectedArtifactType: task.expectedArtifactType,
              budgetCapCents: task.budgetCapCents,
              deadline: new Date(task.deadline),
              priority: task.priority,
              followUpAt: task.followUpAt ? new Date(task.followUpAt) : null,
              acceptanceChecklist: asJson(task.acceptanceChecklist),
            },
          }),
        ),
      );

      await Promise.all(
        state.auditEvents.map((event) =>
          tx.auditEvent.create({
            data: {
              id: event.id,
              createdAt: new Date(event.createdAt),
              companyId: event.companyId,
              actorType: event.actorType,
              actorId: event.actorId,
              subjectType: event.subjectType,
              subjectId: event.subjectId,
              action: event.action,
              payload: asJson(event.payload),
            },
          }),
        ),
      );
    });

    return readState();
  }

  async function reset() {
    await db.$transaction(async (tx: TransactionClient) => {
      await tx.auditEvent.deleteMany({});
      await tx.task.deleteMany({});
      await tx.founderPolicy.deleteMany({});
      await tx.company.deleteMany({});
    });

    return cloneState(defaultState);
  }

  return {
    readState,
    writeState,
    reset,
  };
}
