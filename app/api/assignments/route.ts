import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { assignmentService, createAssignmentSchema, flattenAssignmentError } from "@/features/assignments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createAssignmentSchema.parse(body);
    const assignment = await assignmentService.createAssignmentProposal({
      taskId: parsed.taskId,
      workerId: parsed.workerId,
    });

    return NextResponse.json(assignment, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: flattenAssignmentError(error) }, { status: 400 });
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Assignment failed.",
      },
      { status: 400 },
    );
  }
}
