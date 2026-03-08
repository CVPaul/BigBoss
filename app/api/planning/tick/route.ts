import { NextResponse } from "next/server";

import { planningService, serializePlanningTask } from "@/features/planning/service";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await planningService.runPlanningTick();

    return NextResponse.json({
      status: result.status,
      created_task_count: result.createdTasks.length,
      tasks: result.state.tasks.map(serializePlanningTask),
      recent_audit_actions: result.state.auditEvents.slice(-5).map((event) => event.action),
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
