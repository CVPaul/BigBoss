import { NextResponse } from "next/server";
import { z } from "zod";

import { founderService } from "@/features/founder";
import { auditSubjectTypes } from "@/lib/audit/audit-event";

export const dynamic = "force-dynamic";

const filterSchema = z.object({
  entity: z.enum(["all", ...auditSubjectTypes]).optional(),
  event: z.string().min(1).optional(),
});

function readRequestUrl(request: Request) {
  if (typeof request.url === "string" && request.url.length > 0) {
    return request.url;
  }

  return "http://localhost/api/audit";
}

export async function GET(request: Request) {
  const query = Object.fromEntries(new URL(readRequestUrl(request)).searchParams.entries());
  const filters = filterSchema.safeParse(query);

  if (!filters.success) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  try {
    const snapshot = await founderService.getDashboardSnapshot({
      entityType: filters.data.entity ?? "all",
      eventType: filters.data.event ?? "all",
    });

    return NextResponse.json({
      rows: snapshot.auditCenter.rows,
      totalRows: snapshot.auditCenter.totalRows,
      availableEntityTypes: snapshot.auditCenter.availableEntityTypes,
      availableEventTypes: snapshot.auditCenter.availableEventTypes,
      activeFilters: snapshot.auditCenter.activeFilters,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Audit retrieval failed.",
      },
      { status: 400 },
    );
  }
}
