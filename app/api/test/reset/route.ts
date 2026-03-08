import { NextResponse } from "next/server";

import { resetAssignmentFileStore } from "@/features/assignments";
import { resetDisputeFileStore } from "@/features/disputes";
import { onboardingService } from "@/features/onboarding/service";
import { resetPayoutFileStore } from "@/features/payouts";
import { resetSubmissionFileStore } from "@/features/submissions";
import { resetWorkerSourcingFileStore } from "@/features/workers";

export const dynamic = "force-dynamic";

export async function POST() {
  if (process.env.BIGBOSS_TEST_MODE !== "1") {
    return NextResponse.json(
      {
        error: "not_available",
      },
      { status: 404 },
    );
  }

  const [state, workerSourcing, assignments, submissions, payouts, disputes] = await Promise.all([
    onboardingService.reset(),
    resetWorkerSourcingFileStore(),
    resetAssignmentFileStore(),
    resetSubmissionFileStore(),
    resetPayoutFileStore(),
    resetDisputeFileStore(),
  ]);

  return NextResponse.json(
    {
      onboarding: state,
      workerSourcing,
      assignments,
      submissions,
      payouts,
      disputes,
    },
    { status: 200 },
  );
}
