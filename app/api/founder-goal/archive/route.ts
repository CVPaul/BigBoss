import { NextResponse } from "next/server";

import { founderService } from "@/features/founder";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await founderService.archiveCurrentGoal();

    return NextResponse.json({
      company: result.state.company,
      archived_at: result.changedAt,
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
