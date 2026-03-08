import { createAuditTrail } from "@/lib/audit/audit-event";
import type { TransitionContext } from "@/domain/shared";

export function createTransitionContext(overrides: Partial<TransitionContext> = {}): TransitionContext {
  return {
    companyId: "company_123",
    actor: {
      type: "system",
      id: "bigboss",
    },
    auditTrail: createAuditTrail(),
    now: new Date("2026-03-07T12:00:00.000Z"),
    payload: {},
    ...overrides,
  };
}
