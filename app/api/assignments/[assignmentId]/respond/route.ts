import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { assignmentDecisionSchema, assignmentService, flattenAssignmentError } from "@/features/assignments";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: { assignmentId: string } }) {
  try {
    const body = await request.json();
    const parsed = assignmentDecisionSchema.parse(body);
    await assignmentService.respondToAssignment({
      assignmentId: params.assignmentId,
      workerId: parsed.workerId,
      decision: parsed.decision,
    });
    const inbox = await assignmentService.getWorkerInbox(parsed.workerId);

    return NextResponse.json({ inbox }, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: flattenAssignmentError(error) }, { status: 400 });
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Assignment response failed.",
      },
      { status: 400 },
    );
  }
}
