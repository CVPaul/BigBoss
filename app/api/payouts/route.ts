import { NextResponse } from "next/server";
import { z } from "zod";

import { payoutService } from "@/features/payouts";

export const dynamic = "force-dynamic";

const createPayoutSchema = z.object({
  taskId: z.string().min(1),
  amountCents: z.number().int().positive().optional(),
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
  const body = createPayoutSchema.safeParse(await readRequestBody(request));

  if (!body.success) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  try {
    const result = await payoutService.createPayout(body.data);

    return NextResponse.json(result, { status: result.payout.status === "created" ? 201 : 409 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Payout failed.",
      },
      { status: 400 },
    );
  }
}
