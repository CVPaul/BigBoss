import { NextResponse } from "next/server";

import { planningGoalSchema } from "@/features/planning/schema";
import { planningService, serializePlanningTask } from "@/features/planning/service";
import { onboardingService } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

function createPayload(state: Awaited<ReturnType<typeof onboardingService.getState>>, createdTaskIds: string[] = []) {
  return {
    company_id: state.company?.id ?? null,
    startup_goal: state.company?.businessGoal ?? null,
    paused: state.founderPolicy?.assignmentsPaused ?? null,
    created_task_count: createdTaskIds.length,
    tasks: state.tasks.map(serializePlanningTask),
    created_tasks: state.tasks
      .filter((task) => createdTaskIds.includes(task.id))
      .map(serializePlanningTask),
  };
}

export async function GET() {
  const state = await onboardingService.getState();

  if (!state.company || !state.founderPolicy) {
    return NextResponse.json(
      {
        error: "planning_not_ready",
      },
      { status: 400 },
    );
  }

  return NextResponse.json(createPayload(state));
}

export async function POST(request: Request) {
  try {
    const body = planningGoalSchema.safeParse(await request.json().catch(() => ({})));

    if (!body.success) {
      return NextResponse.json(
        {
          error: "validation_failed",
        },
        { status: 400 },
      );
    }

    const result = await planningService.planFromCurrentGoal({
      startupGoal: body.data.startupGoal,
      actorType: "founder",
      actorId: "founder_1",
      trigger: body.data.startupGoal ? "goal_updated" : "manual_refresh",
    });

    return NextResponse.json(createPayload(result.state, result.createdTasks.map((task) => task.id)), {
      status: 200,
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
