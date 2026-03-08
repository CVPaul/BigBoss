import path from "node:path";

import {
  createPreVettedWorkerInFileStore,
  getWorkerSourcingSnapshotFromFileStore,
  resetWorkerSourcingFileStore,
  submitPublicApplicationInFileStore,
  updatePreVettedWorkerInFileStore,
} from "@/features/workers";

function createTempFile(name: string) {
  return path.join(process.cwd(), ".sisyphus", "tmp", `${name}-${crypto.randomUUID()}.json`);
}

describe("worker sourcing file store", () => {
  beforeEach(async () => {
    process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH = createTempFile("worker-sourcing-store-test");
    await resetWorkerSourcingFileStore();
  });

  afterEach(() => {
    delete process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH;
  });

  it("creates and edits pre-vetted workers for the founder directory", async () => {
    const worker = await createPreVettedWorkerInFileStore({
      displayName: "Morgan Editor",
      email: "morgan@example.com",
      skillTags: ["editing", "research"],
      sampleUrls: ["https://example.com/morgan"],
      rateCents: 4_500,
      availabilityHoursPerWeek: 18,
      status: "suspended",
    });

    await updatePreVettedWorkerInFileStore(worker.id, {
      displayName: "Morgan Editor",
      email: "morgan@example.com",
      skillTags: ["editing", "seo"],
      sampleUrls: ["https://example.com/morgan-updated"],
      rateCents: 4_800,
      availabilityHoursPerWeek: 20,
      status: "approved_pool",
    });

    const snapshot = await getWorkerSourcingSnapshotFromFileStore();
    expect(snapshot.workers).toHaveLength(1);
    expect(snapshot.workers[0]).toMatchObject({
      lane: "pre_vetted",
      status: "approved_pool",
      stripeAccountId: null,
      payoutReady: false,
      canReceiveTasks: true,
      skillTags: ["editing", "seo"],
      sampleUrls: ["https://example.com/morgan-updated"],
    });
  });

  it("connects payouts in-product and derives payout readiness from stripe connection state", async () => {
    const worker = await createPreVettedWorkerInFileStore({
      displayName: "Morgan Editor",
      email: "morgan@example.com",
      skillTags: ["editing", "research"],
      sampleUrls: ["https://example.com/morgan"],
      rateCents: 4_500,
      availabilityHoursPerWeek: 18,
      status: "approved_pool",
      stripeAccountId: null,
    });

    await updatePreVettedWorkerInFileStore(worker.id, {
      displayName: "Morgan Editor",
      email: "morgan@example.com",
      skillTags: ["editing", "research"],
      sampleUrls: ["https://example.com/morgan"],
      rateCents: 4_500,
      availabilityHoursPerWeek: 18,
      status: "approved_pool",
      stripeAccountId: "acct_morgan_ready",
    });

    const snapshot = await getWorkerSourcingSnapshotFromFileStore();
    expect(snapshot.workers[0]).toMatchObject({
      id: worker.id,
      payoutConnected: true,
      payoutReady: true,
      stripeAccountId: "acct_morgan_ready",
    });
  });

  it("keeps workers not payout-ready when no founder-entered stripe account is connected", async () => {
    await createPreVettedWorkerInFileStore({
      displayName: "Casey Researcher",
      email: "casey@example.com",
      skillTags: ["research"],
      sampleUrls: ["https://example.com/casey"],
      rateCents: 3_500,
      availabilityHoursPerWeek: 12,
      status: "approved_pool",
    });

    const snapshot = await getWorkerSourcingSnapshotFromFileStore();
    expect(snapshot.workers[0]).toMatchObject({
      payoutConnected: false,
      payoutReady: false,
      stripeAccountId: null,
    });
  });

  it("keeps inbound public applicants blocked until deterministic screening approves them", async () => {
    const pendingResult = await submitPublicApplicationInFileStore({
      applicantName: "Taylor Writer",
      applicantEmail: "taylor@example.com",
      profileSummary: "I write startup blog drafts and can support a few hours each week.",
      skillTags: ["writer"],
      sampleUrls: ["https://example.com/taylor"],
      desiredRateCents: 10_500,
      availabilityHoursPerWeek: 8,
    });

    const approvedResult = await submitPublicApplicationInFileStore({
      applicantName: "Avery Content",
      applicantEmail: "avery@example.com",
      profileSummary: "I deliver SEO articles with clean drafts, strong research, and reliable weekly availability.",
      skillTags: ["content writer", "seo"],
      sampleUrls: ["https://example.com/avery"],
      desiredRateCents: 4_500,
      availabilityHoursPerWeek: 18,
    });

    expect(pendingResult.screening.applicationStatus).toBe("pending_review");
    expect(pendingResult.canReceiveTasks).toBe(false);
    expect(approvedResult.screening.applicationStatus).toBe("approved_pool");
    expect(approvedResult.canReceiveTasks).toBe(true);

    const snapshot = await getWorkerSourcingSnapshotFromFileStore();
    expect(snapshot.applications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          applicantEmail: "taylor@example.com",
          status: "pending_review",
          canReceiveTasks: false,
        }),
        expect.objectContaining({
          applicantEmail: "avery@example.com",
          status: "approved_pool",
          canReceiveTasks: true,
        }),
      ]),
    );
  });
});
