import { NextResponse } from "next/server";
import { z } from "zod";

import { onboardingService } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

const pauseSchema = z.object({
  paused: z.boolean(),
});

export async function PATCH(request: Request) {
  const body = pauseSchema.safeParse(await request.json());

  if (!body.success) {
    return NextResponse.json(
      {
        error: "validation_failed",
      },
      { status: 400 },
    );
  }

  try {
    const state = await onboardingService.setFounderPauseMode(body.data.paused);

    return NextResponse.json({
      founderPolicy: state.founderPolicy,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "unknown_error",
      },
      { status: 400 },
    );
  }
}
