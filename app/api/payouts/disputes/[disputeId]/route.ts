import { NextResponse } from "next/server";
import { z } from "zod";

import { disputeService } from "@/features/disputes";

export const dynamic = "force-dynamic";

const resolveDisputeSchema = z.object({
  outcome: z.enum(["uphold", "reject"]),
  resolutionNotes: z.string().trim().optional(),
});

export async function PATCH(request: Request, { params }: { params: { disputeId: string } }) {
  const body = resolveDisputeSchema.safeParse(await request.json());

  if (!body.success) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  try {
    const result = await disputeService.resolveReview({
      disputeId: params.disputeId,
      outcome: body.data.outcome,
      resolutionNotes: body.data.resolutionNotes,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Dispute resolution failed.",
      },
      { status: 400 },
    );
  }
}
