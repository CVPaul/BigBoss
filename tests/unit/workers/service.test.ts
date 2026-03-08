import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WorkerDirectoryEntry } from "@/features/workers/types";

type MockWorkerRecord = {
  id: string;
  companyId: string;
  lane: string;
  status: string;
  displayName: string;
  email: string;
  skillTags: string[];
  sampleUrls: string[];
  rateCents: number;
  availability: string | null;
  stripeAccountId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type MockApplicationRecord = {
  id: string;
  companyId: string;
  workerId: string | null;
  status: string;
  applicantName: string;
  applicantEmail: string;
  skillTags: string[];
  sampleUrls: string[];
  desiredRateCents: number;
  notes: string | null;
  createdAt: Date;
};

function createMockDb() {
  const state = {
    companies: [] as Array<Record<string, unknown>>,
    founderPolicies: [] as Array<Record<string, unknown>>,
    workers: [] as MockWorkerRecord[],
    applications: [] as MockApplicationRecord[],
    auditEvents: [] as Array<Record<string, unknown>>,
  };

  let workerCounter = 0;

  const db: any = {
    __state: state,
    company: {
      upsert: vi.fn(async ({ where, create }: { where: { id: string }; create: Record<string, unknown> }) => {
        const existing = state.companies.find((company) => company.id === where.id);

        if (existing) {
          return existing;
        }

        state.companies.push({ ...create });
        return create;
      }),
    },
    founderPolicy: {
      upsert: vi.fn(async ({ where, create }: { where: { companyId: string }; create: Record<string, unknown> }) => {
        const existing = state.founderPolicies.find((policy) => policy.companyId === where.companyId);

        if (existing) {
          return existing;
        }

        state.founderPolicies.push({ ...create });
        return create;
      }),
    },
    worker: {
      findUnique: vi.fn(async ({ where }: { where: { companyId_email: { companyId: string; email: string } } }) => {
        const { companyId, email } = where.companyId_email;
        return state.workers.find((worker) => worker.companyId === companyId && worker.email === email) ?? null;
      }),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: {
            id?: string;
            companyId?: string;
            lane?: string;
            email?: string;
            NOT?: { id?: string };
          };
        }) => {
          return (
            state.workers.find((worker) => {
              if (where.id && worker.id !== where.id) {
                return false;
              }

              if (where.companyId && worker.companyId !== where.companyId) {
                return false;
              }

              if (where.lane && worker.lane !== where.lane) {
                return false;
              }

              if (where.email && worker.email !== where.email) {
                return false;
              }

              if (where.NOT?.id && worker.id === where.NOT.id) {
                return false;
              }

              return true;
            }) ?? null
          );
        },
      ),
      findMany: vi.fn(async () => [...state.workers].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())),
      create: vi.fn(async ({ data }: { data: Omit<MockWorkerRecord, "id" | "createdAt" | "updatedAt"> & { id?: string } }) => {
        const timestamp = new Date(`2026-03-08T00:00:0${workerCounter}.000Z`);
        const worker: MockWorkerRecord = {
          id: data.id ?? `worker_${++workerCounter}`,
          companyId: data.companyId,
          lane: data.lane,
          status: data.status,
          displayName: data.displayName,
          email: data.email,
          skillTags: [...data.skillTags],
          sampleUrls: [...data.sampleUrls],
          rateCents: data.rateCents,
          availability: data.availability,
          stripeAccountId: data.stripeAccountId ?? null,
          createdAt: timestamp,
          updatedAt: timestamp,
        };

        state.workers.push(worker);
        return worker;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockWorkerRecord> }) => {
        const worker = state.workers.find((entry) => entry.id === where.id);

        if (!worker) {
          throw new Error("Worker not found.");
        }

        Object.assign(worker, {
          ...data,
          updatedAt: new Date("2026-03-08T00:10:00.000Z"),
        });

        return worker;
      }),
    },
    application: {
      findMany: vi.fn(async () => [...state.applications]),
    },
    auditEvent: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        state.auditEvents.push(data);
        return data;
      }),
    },
    $transaction: vi.fn(async <T>(callback: (tx: any) => Promise<T>) => callback(db)),
  };

  return db;
}

const { mockDb } = vi.hoisted(() => ({
  mockDb: createMockDb(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockDb,
}));

async function loadWorkersService() {
  return import("@/features/workers/service");
}

function expectPayoutConnection(worker: WorkerDirectoryEntry, stripeAccountId: string | null, ready: boolean) {
  expect(worker).toMatchObject({
    stripeAccountId,
    payoutConnected: ready,
    payoutReady: ready,
  });
}

describe("workers service runtime persistence", () => {
  beforeEach(() => {
    mockDb.__state.companies.length = 0;
    mockDb.__state.founderPolicies.length = 0;
    mockDb.__state.workers.length = 0;
    mockDb.__state.applications.length = 0;
    mockDb.__state.auditEvents.length = 0;
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("persists founder-entered stripe account ids when creating pre-vetted workers", async () => {
    const { createPreVettedWorker, getWorkerSourcingSnapshot } = await loadWorkersService();

    await createPreVettedWorker({
      displayName: "Morgan Editor",
      email: "morgan@example.com",
      skillTags: ["editing", "research"],
      sampleUrls: ["https://example.com/morgan"],
      rateCents: 4500,
      availabilityHoursPerWeek: 18,
      status: "approved_pool",
      stripeAccountId: "acct_morgan_ready",
    });

    expect(mockDb.worker.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stripeAccountId: "acct_morgan_ready",
        }),
      }),
    );

    const snapshot = await getWorkerSourcingSnapshot();
    expect(snapshot.workers).toHaveLength(1);
    expectPayoutConnection(snapshot.workers[0]!, "acct_morgan_ready", true);
  });

  it("updates runtime workers to keep payout readiness derived from stripe connection state", async () => {
    const { createPreVettedWorker, updatePreVettedWorker, getWorkerSourcingSnapshot } = await loadWorkersService();

    const worker = await createPreVettedWorker({
      displayName: "Morgan Editor",
      email: "morgan@example.com",
      skillTags: ["editing", "research"],
      sampleUrls: ["https://example.com/morgan"],
      rateCents: 4500,
      availabilityHoursPerWeek: 18,
      status: "approved_pool",
      stripeAccountId: null,
    });

    await updatePreVettedWorker(worker.id, {
      displayName: "Morgan Editor",
      email: "morgan@example.com",
      skillTags: ["editing", "seo"],
      sampleUrls: ["https://example.com/morgan-updated"],
      rateCents: 4800,
      availabilityHoursPerWeek: 20,
      status: "active",
      stripeAccountId: "acct_morgan_connected",
    });

    expect(mockDb.worker.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stripeAccountId: "acct_morgan_connected",
        }),
      }),
    );

    const snapshot = await getWorkerSourcingSnapshot();
    expect(snapshot.workers).toHaveLength(1);
    expect(snapshot.workers[0]).toMatchObject({
      status: "active",
      skillTags: ["editing", "seo"],
    });
    expectPayoutConnection(snapshot.workers[0]!, "acct_morgan_connected", true);
  });
});
