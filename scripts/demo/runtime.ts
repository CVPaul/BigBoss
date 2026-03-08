import path from "node:path";

import {
  founderSetupPayload,
  goldenPathTimeline,
  passingMarkdownArtifact,
  preVettedWorkerSeed,
  publicApplicantSeed,
} from "../../tests/fixtures/golden-path";

export type DemoSeedStage = "proposal" | "accepted" | "submitted" | "paid";

const stageRank: Record<DemoSeedStage, number> = {
  proposal: 0,
  accepted: 1,
  submitted: 2,
  paid: 3,
};

function resolveDemoPaths() {
  const tmpDirectory = path.join(process.cwd(), ".sisyphus", "tmp");

  return {
    onboarding: process.env.BIGBOSS_ONBOARDING_STATE_PATH ?? path.join(tmpDirectory, "founder-onboarding-state.json"),
    workers: process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH ?? path.join(tmpDirectory, "worker-sourcing-store.json"),
    payouts: process.env.BIGBOSS_PAYOUT_STATE_PATH ?? path.join(tmpDirectory, "payout-store.json"),
    disputes: process.env.BIGBOSS_DISPUTE_STATE_PATH ?? path.join(tmpDirectory, "dispute-store.json"),
  };
}

export function configureDemoEnv() {
  const paths = resolveDemoPaths();

  process.env.BIGBOSS_TEST_MODE = "1";
  process.env.BIGBOSS_DEMO_TODAY = goldenPathTimeline.payoutAt.slice(0, 10);
  process.env.BIGBOSS_DEMO_FIXED_NOW = goldenPathTimeline.proposalAt;
  process.env.BIGBOSS_DEMO_ID_SEED = "task-10-demo-replay";
  process.env.BIGBOSS_ONBOARDING_STATE_PATH = paths.onboarding;
  process.env.BIGBOSS_WORKER_SOURCING_STATE_PATH = paths.workers;
  process.env.BIGBOSS_PAYOUT_STATE_PATH = paths.payouts;
  process.env.BIGBOSS_DISPUTE_STATE_PATH = paths.disputes;

  return paths;
}

async function importModules() {
  configureDemoEnv();

  const [workers, assignments, onboarding, submissions, payouts, founder] = await Promise.all([
    import("../../src/features/workers"),
    import("../../src/features/assignments"),
    import("../../src/features/onboarding/service"),
    import("../../src/features/submissions"),
    import("../../src/features/payouts"),
    import("../../src/features/founder/service"),
  ]);

  return {
    workers: workers as typeof import("../../src/features/workers/index"),
    assignments: assignments as typeof import("../../src/features/assignments/index"),
    onboarding: onboarding as typeof import("../../src/features/onboarding/service"),
    submissions: submissions as typeof import("../../src/features/submissions/index"),
    payouts: payouts as typeof import("../../src/features/payouts/index"),
    founder: founder as typeof import("../../src/features/founder/service"),
  };
}

export async function resetDemoState() {
  const modules = await importModules();
  const [onboarding, workers, assignments, submissions, payouts, disputes] = await Promise.all([
    modules.onboarding.onboardingService.reset(),
    modules.workers.resetWorkerSourcingFileStore(),
    modules.assignments.resetAssignmentFileStore(),
    modules.submissions.resetSubmissionFileStore(),
    modules.payouts.resetPayoutFileStore(),
    (await import("../../src/features/disputes")).resetDisputeFileStore(),
  ]);

  return {
    onboarding,
    workers,
    assignments,
    submissions,
    payouts,
    disputes,
  };
}

export async function seedGoldenPathState(options?: {
  reset?: boolean;
  stage?: DemoSeedStage;
  seedFounder?: boolean;
}) {
  const modules = await importModules();
  const stage = options?.stage ?? "paid";

  if (options?.reset) {
    await resetDemoState();
  }

  let onboardingState = await modules.onboarding.onboardingService.getState();

  if (!onboardingState.company || !onboardingState.founderPolicy) {
    if (options?.seedFounder === false) {
      throw new Error("Founder onboarding is missing. Complete onboarding first or allow the seed to create it.");
    }

    onboardingState = await modules.onboarding.onboardingService.completeFounderOnboarding(founderSetupPayload);
  }

  let workerSnapshot = await modules.workers.getWorkerSourcingSnapshotFromFileStore();
  let preVettedWorker = workerSnapshot.workers.find((worker) => worker.email === preVettedWorkerSeed.email) ?? null;

  if (!preVettedWorker) {
    await modules.workers.createPreVettedWorkerInFileStore({
      ...preVettedWorkerSeed,
      skillTags: [...preVettedWorkerSeed.skillTags],
      sampleUrls: [...preVettedWorkerSeed.sampleUrls],
    });
    workerSnapshot = await modules.workers.getWorkerSourcingSnapshotFromFileStore();
    preVettedWorker = workerSnapshot.workers.find((worker) => worker.email === preVettedWorkerSeed.email) ?? null;
  }

  if (!preVettedWorker) {
    throw new Error("Failed to seed the pre-vetted worker.");
  }

  const seededPreVettedWorker = preVettedWorker;

  await modules.workers.updatePreVettedWorkerInFileStore(seededPreVettedWorker.id, {
    displayName: seededPreVettedWorker.displayName,
    email: seededPreVettedWorker.email,
    skillTags: [...seededPreVettedWorker.skillTags],
    sampleUrls: [...seededPreVettedWorker.sampleUrls],
    rateCents: seededPreVettedWorker.rateCents,
    availabilityHoursPerWeek: Number.parseInt(seededPreVettedWorker.availability ?? "0", 10) || 10,
    status:
      seededPreVettedWorker.status === "approved_pool" ||
      seededPreVettedWorker.status === "active" ||
      seededPreVettedWorker.status === "suspended" ||
      seededPreVettedWorker.status === "rejected"
        ? seededPreVettedWorker.status
        : "approved_pool",
    stripeAccountId: "acct_demo_pre_vetted",
  });
  workerSnapshot = await modules.workers.getWorkerSourcingSnapshotFromFileStore();
  preVettedWorker = workerSnapshot.workers.find((worker) => worker.id === seededPreVettedWorker.id) ?? seededPreVettedWorker;

  let publicApplicant = workerSnapshot.workers.find((worker) => worker.email === publicApplicantSeed.applicantEmail) ?? null;

  if (!publicApplicant) {
    await modules.workers.submitPublicApplicationInFileStore({
      ...publicApplicantSeed,
      skillTags: [...publicApplicantSeed.skillTags],
      sampleUrls: [...publicApplicantSeed.sampleUrls],
    });
    workerSnapshot = await modules.workers.getWorkerSourcingSnapshotFromFileStore();
    publicApplicant = workerSnapshot.workers.find((worker) => worker.email === publicApplicantSeed.applicantEmail) ?? null;
  }

  if (!publicApplicant) {
    throw new Error("Failed to seed the public applicant worker.");
  }

  const primaryTask = onboardingState.tasks[0];
  const secondaryTask = onboardingState.tasks[1];

  if (!primaryTask || !secondaryTask) {
    throw new Error("Golden-path seed requires at least two planned tasks.");
  }

  let assignmentState = await modules.assignments.assignmentService.getState();
  let primaryAssignment = assignmentState.assignments.find(
    (assignment) => assignment.taskId === primaryTask.id && assignment.workerId === preVettedWorker?.id,
  );

  if (!primaryAssignment && stageRank[stage] >= stageRank.proposal) {
    await modules.assignments.assignmentService.createAssignmentProposal({
      taskId: primaryTask.id,
      workerId: preVettedWorker.id,
      now: new Date(goldenPathTimeline.proposalAt),
    });
    assignmentState = await modules.assignments.assignmentService.getState();
    primaryAssignment = assignmentState.assignments.find(
      (assignment) => assignment.taskId === primaryTask.id && assignment.workerId === preVettedWorker?.id,
    );
  }

  if (
    !assignmentState.assignments.some(
      (assignment) => assignment.taskId === secondaryTask.id && assignment.workerId === publicApplicant?.id,
    )
  ) {
    await modules.assignments.assignmentService.createAssignmentProposal({
      taskId: secondaryTask.id,
      workerId: publicApplicant.id,
      now: new Date(goldenPathTimeline.applicantProposalAt),
    });
    assignmentState = await modules.assignments.assignmentService.getState();
  }

  primaryAssignment = assignmentState.assignments.find(
    (assignment) => assignment.taskId === primaryTask.id && assignment.workerId === preVettedWorker?.id,
  );

  if (!primaryAssignment) {
    throw new Error("Failed to seed the primary assignment.");
  }

  if (stageRank[stage] >= stageRank.accepted && primaryAssignment.status === "proposed") {
    await modules.assignments.assignmentService.respondToAssignment({
      assignmentId: primaryAssignment.id,
      workerId: preVettedWorker.id,
      decision: "accept",
      now: new Date(goldenPathTimeline.acceptedAt),
    });
    assignmentState = await modules.assignments.assignmentService.getState();
    primaryAssignment = assignmentState.assignments.find((assignment) => assignment.id === primaryAssignment?.id) ?? primaryAssignment;
  }

  let submissionState = await modules.submissions.submissionService.getState();
  let primarySubmission = submissionState.submissions.find((submission) => submission.assignmentId === primaryAssignment.id);

  if (stageRank[stage] >= stageRank.submitted && !primarySubmission) {
    await modules.submissions.submissionService.submitArtifact({
      assignmentId: primaryAssignment.id,
      workerId: preVettedWorker.id,
      artifactType: "markdown",
      markdown: passingMarkdownArtifact,
      now: new Date(goldenPathTimeline.submittedAt),
    });
    submissionState = await modules.submissions.submissionService.getState();
    primarySubmission = submissionState.submissions.find((submission) => submission.assignmentId === primaryAssignment.id);
  }

  let payoutState = await modules.payouts.payoutService.getState();

  if (
    stageRank[stage] >= stageRank.paid &&
    !payoutState.payouts.some((payout) => payout.taskId === primaryTask.id && payout.status === "created")
  ) {
    await modules.payouts.payoutService.createPayout({
      taskId: primaryTask.id,
      now: new Date(goldenPathTimeline.payoutAt),
    });
    payoutState = await modules.payouts.payoutService.getState();
  }

  onboardingState = await modules.onboarding.onboardingService.getState();
  workerSnapshot = await modules.workers.getWorkerSourcingSnapshotFromFileStore();
  submissionState = await modules.submissions.submissionService.getState();
  const founderSnapshot = await modules.founder.founderService.getDashboardSnapshot();

  return {
    stage,
    company: onboardingState.company,
    founderPolicy: onboardingState.founderPolicy,
    workers: {
      preVetted: workerSnapshot.workers.find((worker) => worker.email === preVettedWorkerSeed.email) ?? null,
      publicApplicant: workerSnapshot.workers.find((worker) => worker.email === publicApplicantSeed.applicantEmail) ?? null,
    },
    tasks: {
      primary: onboardingState.tasks[0] ?? null,
      secondary: onboardingState.tasks[1] ?? null,
    },
    assignments: {
      primary: primaryAssignment,
      secondary:
        assignmentState.assignments.find(
          (assignment) => assignment.taskId === secondaryTask.id && assignment.workerId === publicApplicant?.id,
        ) ?? null,
    },
    latestSubmission:
      submissionState.submissions.find((submission) => submission.assignmentId === primaryAssignment.id) ?? null,
    payout:
      payoutState.payouts.find((payout) => payout.taskId === primaryTask.id && payout.status === "created") ?? null,
    dashboard: {
      pendingPayouts: founderSnapshot.counts.pendingPayouts,
      payoutStatuses: founderSnapshot.counts.payoutStatuses,
      verificationOutcomes: founderSnapshot.counts.verificationOutcomes,
      workerStatuses: founderSnapshot.counts.workerStatuses,
      applicationStatuses: founderSnapshot.counts.applicationStatuses,
    },
  };
}
