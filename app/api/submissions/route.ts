import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { flattenSubmissionError, submissionInputSchema, submissionService } from "@/features/submissions";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = submissionInputSchema.parse(body);

    await submissionService.submitArtifact({
      assignmentId: parsed.assignmentId,
      workerId: parsed.workerId,
      artifactType: parsed.artifactType,
      markdown: parsed.markdown,
      url: parsed.url,
    });

    const workspace = await submissionService.getWorkerSubmissionWorkspace(parsed.workerId);

    return NextResponse.json({ workspace }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: flattenSubmissionError(error) }, { status: 400 });
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Submission failed.",
      },
      { status: 400 },
    );
  }
}
