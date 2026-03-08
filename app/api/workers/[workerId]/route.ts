import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { updatePreVettedWorkerInFileStore } from "@/features/workers";
import { flattenZodError, preVettedWorkerSchema } from "@/features/workers/validation";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: { workerId: string } }) {
  try {
    const body = await request.json();
    const parsed = preVettedWorkerSchema.parse(body);

    const worker = await updatePreVettedWorkerInFileStore(params.workerId, {
      displayName: parsed.displayName,
      email: parsed.email,
      skillTags: parsed.skillTagsText,
      sampleUrls: parsed.sampleUrlsText,
      rateCents: parsed.rateUsd,
      availabilityHoursPerWeek: parsed.availabilityHoursPerWeek,
      status: parsed.status,
      stripeAccountId: parsed.stripeAccountId,
    });

    return NextResponse.json({ workerId: worker.id });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: flattenZodError(error) }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Worker update failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
