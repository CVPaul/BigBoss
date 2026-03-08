import { NextResponse } from "next/server";
import { z } from "zod";

import { disputeService } from "@/features/disputes";

export const dynamic = "force-dynamic";

const createDisputeSchema = z.object({
  assignmentId: z.string().min(1),
  workerId: z.string().min(1),
  submissionId: z.string().min(1).optional(),
  reason: z.string().trim().min(5),
});

async function readRequestBody(request: Request) {
  if (typeof request.json === "function") {
    return request.json();
  }

  if (typeof request.text === "function") {
    const text = await request.text();
    return text ? JSON.parse(text) : null;
  }

  return null;
}

export async function POST(request: Request) {
  const body = createDisputeSchema.safeParse(await readRequestBody(request));

  if (!body.success) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  try {
    const result = await disputeService.requestReview(body.data);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Dispute failed.",
      },
      { status: 400 },
    );
  }
}
