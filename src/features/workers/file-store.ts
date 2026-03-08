import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ApplicationStatus, WorkerLane, WorkerStatus } from "@/domain";
import { createRuntimeId, getRuntimeTimestamp } from "@/lib/demo/deterministic";

import { DEFAULT_COMPANY_NAME, SINGLE_TENANT_COMPANY_ID, SINGLE_TENANT_POLICY_ID } from "./constants";
import { canWorkerReceiveTasks, getTaskEligibilityLabel, normalizeSkillTags, screenWorkerApplication } from "./screening";
import type {
  PreVettedWorkerInput,
  PublicApplicationInput,
  WorkerApplicationEntry,
  WorkerSourcingAuditEventRecord,
  WorkerDirectoryEntry,
  WorkerSourcingSnapshot,
} from "./types";

interface StoredWorker {
  id: string;
  lane: WorkerLane;
  status: WorkerStatus;
  displayName: string;
  email: string;
  skillTags: string[];
  sampleUrls: string[];
  rateCents: number;
  availability: string | null;
  stripeAccountId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StoredApplication {
  id: string;
  workerId: string | null;
  status: ApplicationStatus;
  applicantName: string;
  applicantEmail: string;
  skillTags: string[];
  sampleUrls: string[];
  desiredRateCents: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StoredAuditEvent {
  id: string;
  actorType: "system" | "founder" | "worker";
  actorId: string;
  subjectType: "worker" | "application" | "company" | "founder_policy";
  subjectId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface FileStoreShape {
  company: {
    id: string;
    name: string;
    founderName: string;
    founderEmail: string;
    businessGoal: string;
  };
  founderPolicy: {
    id: string;
    companyId: string;
    dailyBudgetCapCents: number;
    maxPayoutPerTaskCents: number;
    assignmentsPaused: boolean;
    payoutsFrozen: boolean;
    allowedArtifactTypes: Array<"markdown" | "url">;
  };
  workers: StoredWorker[];
  applications: StoredApplication[];
  auditEvents: StoredAuditEvent[];
}

function resolveStorePath() {
  return process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH
    ? path.resolve(process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH)
    : path.join(process.cwd(), ".sisyphus", "tmp", "worker-sourcing-store.json");
}

function nowIso() {
  return getRuntimeTimestamp();
}

function createEmptyStore(): FileStoreShape {
  return {
    company: {
      id: SINGLE_TENANT_COMPANY_ID,
      name: DEFAULT_COMPANY_NAME,
      founderName: "BigBoss Founder",
      founderEmail: "founder@bigboss.local",
      businessGoal: "Publish content that grows a profitable startup.",
    },
    founderPolicy: {
      id: SINGLE_TENANT_POLICY_ID,
      companyId: SINGLE_TENANT_COMPANY_ID,
      dailyBudgetCapCents: 50_000,
      maxPayoutPerTaskCents: 10_000,
      assignmentsPaused: false,
      payoutsFrozen: false,
      allowedArtifactTypes: ["markdown", "url"],
    },
    workers: [],
    applications: [],
    auditEvents: [],
  };
}

async function loadStore() {
  const storePath = resolveStorePath();

  try {
    const raw = await readFile(storePath, "utf8");
    return JSON.parse(raw) as FileStoreShape;
  } catch {
    const emptyStore = createEmptyStore();
    await saveStore(emptyStore);
    return emptyStore;
  }
}

async function saveStore(store: FileStoreShape) {
  const storePath = resolveStorePath();

  await mkdir(path.dirname(storePath), { recursive: true });
  await writeFile(storePath, JSON.stringify(store, null, 2), "utf8");
}

export async function resetWorkerSourcingFileStore() {
  const emptyStore = createEmptyStore();
  await saveStore(emptyStore);
  return toSnapshot(emptyStore);
}

function formatAvailability(hoursPerWeek: number) {
  return `${hoursPerWeek}h/week`;
}

function buildApplicationNotes(profileSummary: string, screeningSummary: string) {
  return `Profile: ${profileSummary}\n\nScreening: ${screeningSummary}`;
}

function sortNewestFirst<T extends { createdAt: string }>(items: T[]) {
  return [...items].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

function isWorkerPayoutReady(worker: Pick<StoredWorker, "stripeAccountId">) {
  return Boolean(worker.stripeAccountId);
}

function isWorkerPayoutConnected(worker: Pick<StoredWorker, "stripeAccountId">) {
  return Boolean(worker.stripeAccountId);
}

function toSnapshot(store: FileStoreShape): WorkerSourcingSnapshot {
  return {
    companyId: store.company.id,
    workers: sortNewestFirst(store.workers).map<WorkerDirectoryEntry>((worker) => ({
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
        createdAt: worker.createdAt,
      })),
    applications: sortNewestFirst(store.applications).map<WorkerApplicationEntry>((application) => {
      const worker = store.workers.find((entry) => entry.id === application.workerId) ?? null;

      return {
        id: application.id,
        status: application.status,
        applicantName: application.applicantName,
        applicantEmail: application.applicantEmail,
        skillTags: application.skillTags,
        sampleUrls: application.sampleUrls,
        desiredRateCents: application.desiredRateCents,
        notes: application.notes,
        workerId: application.workerId,
        workerStatus: worker?.status ?? null,
        canReceiveTasks: worker ? canWorkerReceiveTasks(worker.status) : false,
        createdAt: application.createdAt,
      };
    }),
  };
}

export async function getWorkerSourcingSnapshotFromFileStore() {
  return toSnapshot(await loadStore());
}

export async function getWorkerSourcingAuditTrailFromFileStore(): Promise<WorkerSourcingAuditEventRecord[]> {
  const store = await loadStore();

  return sortNewestFirst(store.auditEvents).map((event) => ({
    id: event.id,
    createdAt: event.createdAt,
    actorType: event.actorType,
    actorId: event.actorId,
    subjectType: event.subjectType,
    subjectId: event.subjectId,
    action: event.action,
    payload: { ...event.payload },
  }));
}

export async function createPreVettedWorkerInFileStore(input: PreVettedWorkerInput) {
  const store = await loadStore();

  if (store.workers.some((worker) => worker.email === input.email)) {
    throw new Error("A worker with that email already exists in the directory.");
  }

  const timestamp = nowIso();
  const worker: StoredWorker = {
    id: createRuntimeId("worker", input.email),
    lane: "pre_vetted",
    status: input.status,
    displayName: input.displayName,
    email: input.email,
    skillTags: normalizeSkillTags(input.skillTags),
    sampleUrls: input.sampleUrls,
    rateCents: input.rateCents,
    availability: formatAvailability(input.availabilityHoursPerWeek),
    stripeAccountId: input.stripeAccountId ?? null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  store.workers.push(worker);
  store.auditEvents.push({
    id: createRuntimeId("audit", `${worker.id}:worker_profile_created:${timestamp}`),
    actorType: "founder",
    actorId: "founder",
    subjectType: "worker",
    subjectId: worker.id,
    action: "worker_profile_created",
    payload: { lane: "pre_vetted", status: worker.status },
    createdAt: timestamp,
  });

  await saveStore(store);
  return worker;
}

export async function updatePreVettedWorkerInFileStore(workerId: string, input: PreVettedWorkerInput) {
  const store = await loadStore();
  const worker = store.workers.find((entry) => entry.id === workerId && entry.lane === "pre_vetted");

  if (!worker) {
    throw new Error("Worker not found.");
  }

  if (store.workers.some((entry) => entry.email === input.email && entry.id !== workerId)) {
    throw new Error("Another worker already uses that email address.");
  }

  worker.displayName = input.displayName;
  worker.email = input.email;
  worker.skillTags = normalizeSkillTags(input.skillTags);
  worker.sampleUrls = input.sampleUrls;
  worker.rateCents = input.rateCents;
  worker.availability = formatAvailability(input.availabilityHoursPerWeek);
  worker.status = input.status;
  worker.stripeAccountId = input.stripeAccountId ?? null;
  worker.updatedAt = nowIso();

  store.auditEvents.push({
    id: createRuntimeId("audit", `${worker.id}:worker_profile_updated:${worker.updatedAt}`),
    actorType: "founder",
    actorId: "founder",
    subjectType: "worker",
    subjectId: worker.id,
    action: "worker_profile_updated",
    payload: { lane: "pre_vetted", eligibility: getTaskEligibilityLabel(input.status) },
    createdAt: worker.updatedAt,
  });

  await saveStore(store);
  return worker;
}

export async function submitPublicApplicationInFileStore(input: PublicApplicationInput) {
  const store = await loadStore();

  if (store.workers.some((worker) => worker.email === input.applicantEmail)) {
    throw new Error("An applicant or worker with that email already exists.");
  }

  const screening = screenWorkerApplication(input);
  const timestamp = nowIso();
  const worker: StoredWorker = {
    id: createRuntimeId("worker", input.applicantEmail),
    lane: "public_applicant",
    status: screening.workerStatus,
    displayName: input.applicantName,
    email: input.applicantEmail,
    skillTags: screening.normalizedSkillTags,
    sampleUrls: input.sampleUrls,
    rateCents: input.desiredRateCents,
    availability: formatAvailability(input.availabilityHoursPerWeek),
    stripeAccountId: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const application: StoredApplication = {
    id: createRuntimeId("application", input.applicantEmail),
    workerId: worker.id,
    status: screening.applicationStatus,
    applicantName: input.applicantName,
    applicantEmail: input.applicantEmail,
    skillTags: screening.normalizedSkillTags,
    sampleUrls: input.sampleUrls,
    desiredRateCents: input.desiredRateCents,
    notes: buildApplicationNotes(input.profileSummary, screening.summary),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  store.workers.push(worker);
  store.applications.push(application);
  store.auditEvents.push(
      {
        id: createRuntimeId("audit", `${application.id}:application_submitted:${timestamp}`),
      actorType: "worker",
      actorId: application.applicantEmail,
      subjectType: "application",
      subjectId: application.id,
      action: "application_submitted",
      payload: { lane: "public_applicant", desiredRateCents: application.desiredRateCents },
      createdAt: timestamp,
    },
      {
        id: createRuntimeId("audit", `${application.id}:application_screened:${timestamp}`),
      actorType: "system",
      actorId: "bigboss",
      subjectType: "application",
      subjectId: application.id,
      action: "application_screened",
      payload: {
        status: screening.applicationStatus,
        reasonCodes: screening.reasonCodes,
        canReceiveTasks: canWorkerReceiveTasks(worker.status),
      },
      createdAt: timestamp,
    },
      {
        id: createRuntimeId("audit", `${worker.id}:${worker.status}:${timestamp}`),
      actorType: "system",
      actorId: "bigboss",
      subjectType: "worker",
      subjectId: worker.id,
      action:
        worker.status === "approved_pool"
          ? "worker_approved_pool"
          : worker.status === "pending_review"
            ? "worker_pending_review"
            : "worker_rejected",
      payload: {
        from: "applied",
        to: worker.status,
        lane: "public_applicant",
        screeningStatus: screening.applicationStatus,
        reasonCodes: screening.reasonCodes,
      },
      createdAt: timestamp,
    },
  );

  await saveStore(store);

  return {
    application,
    worker,
    screening,
    canReceiveTasks: canWorkerReceiveTasks(worker.status),
  };
}
