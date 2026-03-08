import type { AuditActor, AuditSubjectType, AuditTrail } from "@/lib/audit/audit-event";
import { appendAuditEvent, createAuditEvent } from "@/lib/audit/audit-event";

export type Frozen<T> = Readonly<T>;

export interface TransitionContext {
  readonly companyId: string;
  readonly actor: AuditActor;
  readonly auditTrail?: AuditTrail;
  readonly now?: Date;
  readonly payload?: Record<string, unknown>;
}

export interface TransitionResult<TSnapshot> {
  readonly snapshot: Frozen<TSnapshot>;
  readonly auditTrail: AuditTrail;
}

export function deepFreeze<T>(value: T): Frozen<T> {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.getOwnPropertyNames(value).forEach((property) => {
      const nested = (value as Record<string, unknown>)[property];

      if (nested && typeof nested === "object") {
        deepFreeze(nested);
      }
    });

    Object.freeze(value);
  }

  return value as Frozen<T>;
}

export function freezeSnapshot<T extends Record<string, unknown>>(snapshot: T): Frozen<T> {
  return deepFreeze({ ...snapshot });
}

export function withAudit<TSnapshot extends { id: string; status: string }>(args: {
  snapshot: TSnapshot;
  context: TransitionContext;
  subjectType: AuditSubjectType;
  action: string;
  previousStatus: string;
}): TransitionResult<TSnapshot> {
  const event = createAuditEvent({
    actor: args.context.actor,
    subject: { type: args.subjectType, id: args.snapshot.id },
    action: args.action,
    payload: {
      from: args.previousStatus,
      to: args.snapshot.status,
      ...(args.context.payload ?? {}),
    },
    timestamp: (args.context.now ?? new Date()).toISOString(),
  });

  return {
    snapshot: freezeSnapshot(args.snapshot),
    auditTrail: appendAuditEvent(args.context.auditTrail ?? { events: [] }, event),
  };
}
