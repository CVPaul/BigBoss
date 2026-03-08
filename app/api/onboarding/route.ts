import { NextResponse } from "next/server";

import { FounderOnboardingValidationError } from "@/features/onboarding/schema";
import { onboardingService } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const state = await onboardingService.completeFounderOnboarding(body);

    return NextResponse.json(state, {
      status: 201,
    });
  } catch (error) {
    if (error instanceof FounderOnboardingValidationError) {
      return NextResponse.json(
        {
          error: "validation_failed",
          issues: error.issues,
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        error: "unknown_error",
      },
      { status: 500 },
    );
  }
}
