import { appendAuditEvent, createAuditEvent, createAuditTrail } from "@/lib/audit/audit-event";

describe("audit primitives", () => {
  it("records immutable events with actor, subject, action, payload, and timestamp", () => {
    const payload = { status: "assigned", nested: { sequence: 1 } };

    const event = createAuditEvent({
      actor: { type: "system", id: "bigboss" },
      subject: { type: "task", id: "task_123" },
      action: "task_assigned",
      payload,
      timestamp: "2026-03-07T12:00:00.000Z",
    });

    payload.status = "mutated";
    payload.nested.sequence = 2;

    expect(event).toEqual({
      actor: { type: "system", id: "bigboss" },
      subject: { type: "task", id: "task_123" },
      action: "task_assigned",
      payload: { status: "assigned", nested: { sequence: 1 } },
      timestamp: "2026-03-07T12:00:00.000Z",
    });
    expect(Object.isFrozen(event)).toBe(true);
    expect(Object.isFrozen(event.payload)).toBe(true);
    expect(Object.isFrozen(event.payload.nested)).toBe(true);
  });

  it("appends immutable events in order", () => {
    const first = createAuditEvent({
      actor: { type: "system", id: "bigboss" },
      subject: { type: "task", id: "task_123" },
      action: "task_created",
      payload: { to: "created" },
      timestamp: "2026-03-07T12:00:00.000Z",
    });

    const second = createAuditEvent({
      actor: { type: "system", id: "bigboss" },
      subject: { type: "task", id: "task_123" },
      action: "task_assigned",
      payload: { to: "assigned" },
      timestamp: "2026-03-07T12:01:00.000Z",
    });

    const trail = appendAuditEvent(appendAuditEvent(createAuditTrail(), first), second);

    expect(trail.events.map((event) => event.action)).toEqual(["task_created", "task_assigned"]);
    expect(Object.isFrozen(trail)).toBe(true);
    expect(Object.isFrozen(trail.events)).toBe(true);
  });
});
