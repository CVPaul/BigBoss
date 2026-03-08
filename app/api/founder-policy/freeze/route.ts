import { NextResponse } from "next/server";
import { z } from "zod";

import { onboardingService } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

const freezeSchema = z.object({
  frozen: z.boolean(),
});

export async function PATCH(request: Request) {
  const body = freezeSchema.safeParse(await request.json());

  if (!body.success) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  try {
    const result = await onboardingService.setFounderPayoutFreezeMode(body.data.frozen);

    return NextResponse.json({
      founderPolicy: result.state.founderPolicy,
      changed_at: result.changedAt,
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
