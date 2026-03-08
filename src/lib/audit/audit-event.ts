export const auditActorTypes = ["system", "founder", "worker"] as const;
export type AuditActorType = (typeof auditActorTypes)[number];

export const auditSubjectTypes = [
  "company",
  "founder_policy",
  "worker",
  "application",
  "task",
  "assignment",
  "submission",
  "verification",
  "payout",
  "dispute",
] as const;
export type AuditSubjectType = (typeof auditSubjectTypes)[number];

export interface AuditActor {
  readonly type: AuditActorType;
  readonly id: string;
}

export interface AuditSubject {
  readonly type: AuditSubjectType;
  readonly id: string;
}

export interface AuditEvent<TPayload extends Record<string, unknown> = Record<string, unknown>> {
  readonly actor: AuditActor;
  readonly subject: AuditSubject;
  readonly action: string;
  readonly payload: Readonly<TPayload>;
  readonly timestamp: string;
}

export interface AuditTrail {
  readonly events: readonly AuditEvent[];
}

function clonePayload<TPayload extends Record<string, unknown>>(payload: TPayload): TPayload {
  return globalThis.structuredClone
    ? globalThis.structuredClone(payload)
    : JSON.parse(JSON.stringify(payload));
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.getOwnPropertyNames(value).forEach((property) => {
      const nested = (value as Record<string, unknown>)[property];

      if (nested && typeof nested === "object") {
        deepFreeze(nested);
      }
    });

    Object.freeze(value);
  }

  return value as Readonly<T>;
}

export function createAuditEvent<TPayload extends Record<string, unknown>>({
  actor,
  subject,
  action,
  payload,
  timestamp = new Date().toISOString(),
}: {
  actor: AuditActor;
  subject: AuditSubject;
  action: string;
  payload: TPayload;
  timestamp?: string;
}): AuditEvent<TPayload> {
  return deepFreeze({
    actor: { ...actor },
    subject: { ...subject },
    action,
    payload: clonePayload(payload),
    timestamp,
  });
}

export function createAuditTrail(events: readonly AuditEvent[] = []): AuditTrail {
  return deepFreeze({
    events: [...events],
  });
}

export function appendAuditEvent(trail: AuditTrail, event: AuditEvent): AuditTrail {
  return createAuditTrail([...trail.events, event]);
}
