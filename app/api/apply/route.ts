import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { getTaskEligibilityLabel, submitPublicApplicationInFileStore } from "@/features/workers";
import { flattenZodError, publicApplicationSchema } from "@/features/workers/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = publicApplicationSchema.parse(body);

    const result = await submitPublicApplicationInFileStore({
      applicantName: parsed.applicantName,
      applicantEmail: parsed.applicantEmail,
      profileSummary: parsed.profileSummary,
      skillTags: parsed.skillTagsText,
      sampleUrls: parsed.sampleUrlsText,
      desiredRateCents: parsed.desiredRateUsd,
      availabilityHoursPerWeek: parsed.availabilityHoursPerWeek,
    });

    return NextResponse.json({
      applicationId: result.application.id,
      workerId: result.worker.id,
      status: result.screening.applicationStatus,
      eligibility: getTaskEligibilityLabel(result.worker.status),
      canReceiveTasks: result.canReceiveTasks,
      reasonCodes: result.screening.reasonCodes,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: flattenZodError(error) }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Application failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
