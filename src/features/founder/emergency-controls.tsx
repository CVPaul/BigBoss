"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface FounderEmergencyControlsProps {
  initialAssignmentsPaused: boolean;
  initialPayoutsFrozen: boolean;
  initialGoalArchived: boolean;
}

interface ControlState {
  assignmentsPaused: boolean;
  payoutsFrozen: boolean;
  goalArchived: boolean;
}

function getEmergencySummary(controls: ControlState) {
  const activeLabels = [
    controls.assignmentsPaused ? "assignments paused" : null,
    controls.payoutsFrozen ? "payouts frozen" : null,
    controls.goalArchived ? "goal archived" : null,
  ].filter(Boolean);

  if (activeLabels.length === 0) {
    return "All founder emergency controls are currently clear.";
  }

  return `Active founder override${activeLabels.length > 1 ? "s" : ""}: ${activeLabels.join(", ")}.`;
}

export function FounderEmergencyControls({
  initialAssignmentsPaused,
  initialPayoutsFrozen,
  initialGoalArchived,
}: FounderEmergencyControlsProps) {
  const router = useRouter();
  const [controls, setControls] = useState<ControlState>({
    assignmentsPaused: initialAssignmentsPaused,
    payoutsFrozen: initialPayoutsFrozen,
    goalArchived: initialGoalArchived,
  });
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [pendingAction, setPendingAction] = useState<"pause" | "freeze" | "archive" | null>(null);

  async function runMutation(args: {
    action: "pause" | "freeze" | "archive";
    url: string;
    method: "PATCH" | "POST";
    body?: Record<string, unknown>;
    onSuccess: (payload: any) => void;
    successMessage: string;
  }) {
    try {
      setPendingAction(args.action);
      setStatusMessage("Applying founder override…");

      const response = await fetch(args.url, {
        method: args.method,
        headers: args.body ? { "content-type": "application/json" } : undefined,
        body: args.body ? JSON.stringify(args.body) : undefined,
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? "Founder override failed.");
      }

      args.onSuccess(payload);
      setStatusMessage(args.successMessage);
      router.refresh();
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Founder override failed.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <section className="bb-command-card">
      <div className="bb-command-header">
        <div>
          <span className="bb-kicker">Emergency controls</span>
          <h2 className="bb-card-title">Founder stop switches stay on the glass.</h2>
        </div>
        <div className="bb-inline-meta">
          <span className="bb-badge" data-tone={controls.assignmentsPaused ? "warning" : "success"}>
            {controls.assignmentsPaused ? "Assignments paused" : "Assignments live"}
          </span>
          <span className="bb-badge" data-tone={controls.payoutsFrozen ? "warning" : "success"}>
            {controls.payoutsFrozen ? "Payouts frozen" : "Payouts live"}
          </span>
          <span className="bb-badge" data-tone={controls.goalArchived ? "warning" : "success"}>
            {controls.goalArchived ? "Goal archived" : "Goal active"}
          </span>
        </div>
      </div>

      <p className="bb-copy">
        These switches are immediate: assignment proposals stop, payouts freeze, and archived goals stop future planning ticks.
      </p>

      <div className="bb-command-actions">
        <button
          className="bb-button-secondary"
          disabled={pendingAction !== null}
          onClick={() =>
            runMutation({
              action: "pause",
              url: "/api/founder-policy/pause",
              method: "PATCH",
              body: { paused: !controls.assignmentsPaused },
              onSuccess: (payload) => {
                setControls((current) => ({
                  ...current,
                  assignmentsPaused: Boolean(payload.founderPolicy?.assignmentsPaused),
                }));
              },
              successMessage: !controls.assignmentsPaused
                ? "Assignments paused. New proposals stop immediately."
                : "Assignments resumed. BigBoss can propose work again.",
            })
          }
          type="button"
        >
          {controls.assignmentsPaused ? "Resume assignments" : "Pause assignments"}
        </button>

        <button
          className="bb-button-secondary"
          disabled={pendingAction !== null}
          onClick={() =>
            runMutation({
              action: "freeze",
              url: "/api/founder-policy/freeze",
              method: "PATCH",
              body: { frozen: !controls.payoutsFrozen },
              onSuccess: (payload) => {
                setControls((current) => ({
                  ...current,
                  payoutsFrozen: Boolean(payload.founderPolicy?.payoutsFrozen),
                }));
              },
              successMessage: !controls.payoutsFrozen
                ? "Payouts frozen. Release attempts now block immediately."
                : "Payouts resumed. Eligible work can pay out again.",
            })
          }
          type="button"
        >
          {controls.payoutsFrozen ? "Resume payouts" : "Freeze payouts"}
        </button>

        <button
          className="bb-button bb-button--danger"
          disabled={pendingAction !== null || controls.goalArchived}
          onClick={() =>
            runMutation({
              action: "archive",
              url: "/api/founder-goal/archive",
              method: "POST",
              onSuccess: () => {
                setControls((current) => ({
                  ...current,
                  goalArchived: true,
                }));
              },
              successMessage: "Goal archived. Future planning ticks are now blocked for this goal.",
            })
          }
          type="button"
        >
          {controls.goalArchived ? "Goal archived" : "Archive goal"}
        </button>
      </div>

      <div aria-live="polite" className="bb-command-status" role="status">
        {statusMessage || getEmergencySummary(controls)}
      </div>
    </section>
  );
}
