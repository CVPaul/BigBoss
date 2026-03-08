import { NextResponse } from "next/server";

import { getHealthPayload } from "@/features/health";

export async function GET() {
  return NextResponse.json(getHealthPayload());
}
