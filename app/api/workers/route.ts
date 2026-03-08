import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { createPreVettedWorkerInFileStore, getWorkerSourcingSnapshotFromFileStore } from "@/features/workers";
import { flattenZodError, preVettedWorkerSchema } from "@/features/workers/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await getWorkerSourcingSnapshotFromFileStore();
  return NextResponse.json(snapshot);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = preVettedWorkerSchema.parse(body);

    const worker = await createPreVettedWorkerInFileStore({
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

    const message = error instanceof Error ? error.message : "Worker save failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
