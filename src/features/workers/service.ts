import { randomUUID } from "node:crypto";

import { Prisma } from "@prisma/client";

import { createWorkerSnapshot, transitionWorker } from "@/domain";
import { createAuditEvent } from "@/lib/audit/audit-event";
import { prisma } from "@/lib/prisma";

import { DEFAULT_COMPANY_NAME, SINGLE_TENANT_COMPANY_ID, SINGLE_TENANT_POLICY_ID } from "./constants";
import { canWorkerReceiveTasks, getTaskEligibilityLabel, normalizeSkillTags, screenWorkerApplication } from "./screening";
import type {
  PreVettedWorkerInput,
  PublicApplicationInput,
  WorkerApplicationEntry,
  WorkerDirectoryEntry,
  WorkerSourcingSnapshot,
} from "./types";

const db = prisma as any;

function asJson(value: Record<string, unknown>) {
  return value as Prisma.InputJsonValue;
}

function formatAvailability(hoursPerWeek: number) {
  return `${hoursPerWeek}h/week`;
}

function buildApplicationNotes(profileSummary: string, screeningSummary: string) {
  return `Profile: ${profileSummary}\n\nScreening: ${screeningSummary}`;
}

function isWorkerPayoutReady(worker: { stripeAccountId: string | null }) {
  return Boolean(worker.stripeAccountId);
}

function isWorkerPayoutConnected(worker: { stripeAccountId: string | null }) {
  return Boolean(worker.stripeAccountId);
}

type TransactionClient = any;

async function persistAuditEvents(tx: TransactionClient, companyId: string, events: Array<ReturnType<typeof createAuditEvent>>) {
  await Promise.all(
    events.map((event) =>
      tx.auditEvent.create({
        data: {
          companyId,
          actorType: event.actor.type,
          actorId: event.actor.id,
          subjectType: event.subject.type,
          subjectId: event.subject.id,
          action: event.action,
          payload: asJson(event.payload),
          createdAt: new Date(event.timestamp),
        },
      }),
    ),
  );
}

export async function ensureSingleTenantContext() {
  const company = await db.company.upsert({
    where: {
      id: SINGLE_TENANT_COMPANY_ID,
    },
    update: {},
    create: {
      id: SINGLE_TENANT_COMPANY_ID,
      name: DEFAULT_COMPANY_NAME,
      founderName: "BigBoss Founder",
      founderEmail: "founder@bigboss.local",
      businessGoal: "Publish content that grows a profitable startup.",
    },
  });

  await db.founderPolicy.upsert({
    where: {
      companyId: SINGLE_TENANT_COMPANY_ID,
    },
    update: {},
    create: {
      id: SINGLE_TENANT_POLICY_ID,
      companyId: SINGLE_TENANT_COMPANY_ID,
      dailyBudgetCapCents: 50_000,
      maxPayoutPerTaskCents: 10_000,
      assignmentsPaused: false,
      payoutsFrozen: false,
      allowedArtifactTypes: ["markdown", "url"],
    },
  });

  return company;
}

export async function getWorkerSourcingSnapshot(): Promise<WorkerSourcingSnapshot> {
  await ensureSingleTenantContext();

  const [workers, applications] = await Promise.all([
    db.worker.findMany({
      where: { companyId: SINGLE_TENANT_COMPANY_ID },
      orderBy: [{ createdAt: "desc" }],
    }),
    db.application.findMany({
      where: { companyId: SINGLE_TENANT_COMPANY_ID },
      include: { worker: true },
      orderBy: [{ createdAt: "desc" }],
    }),
  ]);

  return {
    companyId: SINGLE_TENANT_COMPANY_ID,
    workers: workers.map((worker: any): WorkerDirectoryEntry => ({
      id: worker.id,
      lane: worker.lane,
      status: worker.status,
      displayName: worker.displayName,
      email: worker.email,
      skillTags: worker.skillTags,
      sampleUrls: worker.sampleUrls,
      rateCents: worker.rateCents,
      availability: worker.availability,
      stripeAccountId: worker.stripeAccountId,
      payoutConnected: isWorkerPayoutConnected(worker),
      payoutReady: isWorkerPayoutReady(worker),
      canReceiveTasks: canWorkerReceiveTasks(worker.status),
      createdAt: worker.createdAt.toISOString(),
    })),
    applications: applications.map((application: any): WorkerApplicationEntry => ({
      id: application.id,
      status: application.status,
      applicantName: application.applicantName,
      applicantEmail: application.applicantEmail,
      skillTags: application.skillTags,
      sampleUrls: application.sampleUrls,
      desiredRateCents: application.desiredRateCents,
      notes: application.notes,
      workerId: application.workerId,
      workerStatus: application.worker?.status ?? null,
      canReceiveTasks: application.worker ? canWorkerReceiveTasks(application.worker.status) : false,
      createdAt: application.createdAt.toISOString(),
    })),
  };
}

export async function createPreVettedWorker(input: PreVettedWorkerInput) {
  await ensureSingleTenantContext();

  const existingWorker = await db.worker.findUnique({
    where: {
      companyId_email: {
        companyId: SINGLE_TENANT_COMPANY_ID,
        email: input.email,
      },
    },
  });

  if (existingWorker) {
    throw new Error("A worker with that email already exists in the directory.");
  }

  const worker = await db.worker.create({
    data: {
      companyId: SINGLE_TENANT_COMPANY_ID,
      lane: "pre_vetted",
      status: input.status,
      displayName: input.displayName,
      email: input.email,
      skillTags: normalizeSkillTags(input.skillTags),
      sampleUrls: input.sampleUrls,
      rateCents: input.rateCents,
      availability: formatAvailability(input.availabilityHoursPerWeek),
      stripeAccountId: input.stripeAccountId ?? null,
    },
  });

  await db.auditEvent.create({
    data: {
      companyId: SINGLE_TENANT_COMPANY_ID,
      actorType: "founder",
      actorId: "founder",
      subjectType: "worker",
      subjectId: worker.id,
      action: "worker_profile_created",
      payload: asJson({ lane: "pre_vetted", status: worker.status }),
    },
  });

  return worker;
}

export async function updatePreVettedWorker(workerId: string, input: PreVettedWorkerInput) {
  await ensureSingleTenantContext();

  const existingWorker = await db.worker.findFirst({
    where: {
      id: workerId,
      companyId: SINGLE_TENANT_COMPANY_ID,
      lane: "pre_vetted",
    },
  });

  if (!existingWorker) {
    throw new Error("Worker not found.");
  }

  const duplicate = await db.worker.findFirst({
    where: {
      companyId: SINGLE_TENANT_COMPANY_ID,
      email: input.email,
      NOT: {
        id: workerId,
      },
    },
  });

  if (duplicate) {
    throw new Error("Another worker already uses that email address.");
  }

  const auditEvents: Array<ReturnType<typeof createAuditEvent>> = [
    createAuditEvent({
      actor: { type: "founder", id: "founder" },
      subject: { type: "worker", id: workerId },
      action: "worker_profile_updated",
      payload: {
        lane: "pre_vetted",
        eligibility: getTaskEligibilityLabel(input.status),
      },
    }),
  ];

  if (existingWorker.status !== input.status) {
    const transition = transitionWorker(
      createWorkerSnapshot({
        id: existingWorker.id,
        lane: existingWorker.lane,
        displayName: existingWorker.displayName,
        status: existingWorker.status,
        payoutReady: isWorkerPayoutReady(existingWorker),
      }),
      input.status,
      {
        companyId: SINGLE_TENANT_COMPANY_ID,
        actor: {
          type: "founder",
          id: "founder",
        },
        payload: {
          lane: "pre_vetted",
        },
      },
    );

    auditEvents.push(...transition.auditTrail.events);
  }

  const updatedWorker = await db.$transaction(async (tx: TransactionClient) => {
    const worker = await tx.worker.update({
      where: {
        id: workerId,
      },
      data: {
        displayName: input.displayName,
        email: input.email,
        skillTags: normalizeSkillTags(input.skillTags),
        sampleUrls: input.sampleUrls,
        rateCents: input.rateCents,
        availability: formatAvailability(input.availabilityHoursPerWeek),
        status: input.status,
        stripeAccountId: input.stripeAccountId ?? null,
      },
    });

    await persistAuditEvents(tx, SINGLE_TENANT_COMPANY_ID, auditEvents);

    return worker;
  });

  return updatedWorker;
}

export async function submitPublicApplication(input: PublicApplicationInput) {
  await ensureSingleTenantContext();

  const duplicateWorker = await db.worker.findUnique({
    where: {
      companyId_email: {
        companyId: SINGLE_TENANT_COMPANY_ID,
        email: input.applicantEmail,
      },
    },
  });

  if (duplicateWorker) {
    throw new Error("An applicant or worker with that email already exists.");
  }

  const screening = screenWorkerApplication(input);
  const workerId = randomUUID();
  const workerTransition = transitionWorker(
    createWorkerSnapshot({
      id: workerId,
      lane: "public_applicant",
      displayName: input.applicantName,
      status: "applied",
      payoutReady: false,
    }),
    screening.workerStatus,
    {
      companyId: SINGLE_TENANT_COMPANY_ID,
      actor: {
        type: "system",
        id: "bigboss",
      },
      payload: {
        lane: "public_applicant",
        screeningStatus: screening.applicationStatus,
        reasonCodes: screening.reasonCodes,
      },
    },
  );

  const result = await db.$transaction(async (tx: TransactionClient) => {
    const worker = await tx.worker.create({
      data: {
        id: workerId,
        companyId: SINGLE_TENANT_COMPANY_ID,
        lane: "public_applicant",
        status: screening.workerStatus,
        displayName: input.applicantName,
        email: input.applicantEmail,
        skillTags: screening.normalizedSkillTags,
        sampleUrls: input.sampleUrls,
        rateCents: input.desiredRateCents,
        availability: formatAvailability(input.availabilityHoursPerWeek),
        stripeAccountId: null,
      },
    });

    const application = await tx.application.create({
      data: {
        companyId: SINGLE_TENANT_COMPANY_ID,
        workerId: worker.id,
        status: screening.applicationStatus,
        applicantName: input.applicantName,
        applicantEmail: input.applicantEmail,
        skillTags: screening.normalizedSkillTags,
        sampleUrls: input.sampleUrls,
        desiredRateCents: input.desiredRateCents,
        notes: buildApplicationNotes(input.profileSummary, screening.summary),
      },
    });

    const submittedEvent = createAuditEvent({
      actor: { type: "worker", id: application.applicantEmail },
      subject: { type: "application", id: application.id },
      action: "application_submitted",
      payload: {
        lane: "public_applicant",
        desiredRateCents: application.desiredRateCents,
      },
    });

    const screenedEvent = createAuditEvent({
      actor: { type: "system", id: "bigboss" },
      subject: { type: "application", id: application.id },
      action: "application_screened",
      payload: {
        status: screening.applicationStatus,
        reasonCodes: screening.reasonCodes,
        canReceiveTasks: canWorkerReceiveTasks(screening.workerStatus),
      },
    });

    await persistAuditEvents(tx, SINGLE_TENANT_COMPANY_ID, [
      submittedEvent,
      screenedEvent,
      ...workerTransition.auditTrail.events,
    ]);

    return {
      application,
      worker,
    };
  });

  return {
    ...result,
    screening,
    canReceiveTasks: canWorkerReceiveTasks(result.worker.status),
  };
}
