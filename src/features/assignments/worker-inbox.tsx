"use client";

import { useEffect, useState } from "react";

import type { WorkerInboxView } from "@/features/assignments/types";

const artifactLabels = {
  markdown: "Markdown brief",
  url: "Published URL",
} as const;

const workerStatusLabels = {
  approved_pool: "Approved for assignments",
  pending_review: "Awaiting founder review",
  active: "Active on a task",
  suspended: "Temporarily paused",
  rejected: "Not approved",
} as const;

const assignmentStatusLabels = {
  proposed: "Awaiting response",
  accepted: "Accepted",
  declined: "Declined",
  completed: "Completed",
} as const;

function formatWorkerStatus(status: string) {
  return workerStatusLabels[status as keyof typeof workerStatusLabels] ?? status.replace(/_/g, " ");
}

function formatAssignmentStatus(status: string) {
  return assignmentStatusLabels[status as keyof typeof assignmentStatusLabels] ?? status.replace(/_/g, " ");
}

function formatLaneLabel(lane: string) {
  return lane
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

type BannerState = {
  type: "idle" | "success" | "error";
  message: string;
};

type SubmissionWorkspaceState = "idle" | "preparing" | "ready" | "error";

function formatUsd(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

function formatDeadline(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function WorkerInbox({ initialInbox }: { initialInbox: WorkerInboxView }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [inbox, setInbox] = useState(initialInbox);
  const [banner, setBanner] = useState<BannerState>({ type: "idle", message: "" });
  const [pendingDecision, setPendingDecision] = useState<"accept" | "decline" | null>(null);
  const [submissionWorkspaceState, setSubmissionWorkspaceState] = useState<SubmissionWorkspaceState>(
    initialInbox.inboxState === "accepted" ? "preparing" : "idle",
  );

  const submissionWorkspaceHref = inbox.worker ? `/worker/${inbox.worker.id}/submission` : null;

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function prepareSubmissionWorkspace() {
      if (inbox.inboxState !== "accepted" || !submissionWorkspaceHref) {
        setSubmissionWorkspaceState("idle");
        return;
      }

      setSubmissionWorkspaceState("preparing");

      try {
        const response = await fetch(submissionWorkspaceHref, {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Submission workspace warmup failed.");
        }

        await response.text();

        if (!isCancelled) {
          setSubmissionWorkspaceState("ready");
        }
      } catch {
        if (!isCancelled) {
          setSubmissionWorkspaceState("error");
        }
      }
    }

    void prepareSubmissionWorkspace();

    return () => {
      isCancelled = true;
    };
  }, [inbox.inboxState, submissionWorkspaceHref]);

  async function handleDecision(decision: "accept" | "decline") {
    if (!inbox.worker || !inbox.currentAssignment) {
      return;
    }

    setPendingDecision(decision);
    setBanner({ type: "idle", message: "" });

    try {
      const response = await fetch(`/api/assignments/${inbox.currentAssignment.id}/respond`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          workerId: inbox.worker.id,
          decision,
        }),
      });

      const result = (await response.json()) as { inbox?: WorkerInboxView; error?: string };

      if (!response.ok || !result.inbox) {
        setBanner({ type: "error", message: result.error ?? "BigBoss could not record your response." });
        return;
      }

      setInbox(result.inbox);
      setBanner({
        type: "success",
        message:
          decision === "accept"
            ? "Mission accepted. BigBoss locked this brief as your active task."
            : "Mission declined. BigBoss returned the brief to sourcing.",
      });
    } catch {
      setBanner({ type: "error", message: "BigBoss could not record your response." });
    } finally {
      setPendingDecision(null);
    }
  }

  const workerLabel = inbox.worker ? `${inbox.worker.displayName} · ${formatLaneLabel(inbox.worker.lane)}` : "Worker lookup";

  return (
    <div className="bb-page">
      <header className="bb-page-header bb-panel">
        <div className="bb-nav-row">
          <div>
            <span className="bb-kicker">Worker inbox</span>
            <h1 className="bb-section-heading">Mission brief channel</h1>
          </div>
          <div className="bb-inline-meta">
            <span className="bb-badge">{workerLabel}</span>
            {inbox.worker ? <span className="bb-badge">Status {formatWorkerStatus(inbox.worker.status)}</span> : null}
          </div>
        </div>
        <p className="bb-copy">
          BigBoss surfaces the exact rationale, budget guardrail, deadline pressure, and acceptance checklist before a worker commits.
        </p>
        {inbox.companyName ? (
          <div className="bb-inline-meta">
            <span className="bb-badge">Company {inbox.companyName}</span>
            <span className="bb-badge" data-tone={inbox.approvalRequired ? "warning" : "success"}>
              {inbox.approvalRequired ? "Approval gate active" : "Inbox open"}
            </span>
          </div>
        ) : null}
      </header>

      {banner.type !== "idle" ? (
        <p className={banner.type === "error" ? "bb-error-banner" : "bb-success-banner"} role="status">
          {banner.message}
        </p>
      ) : null}

      {inbox.inboxState === "worker_not_found" ? (
        <section className="bb-settings-card bb-outline-card">
          <span className="bb-section-label">Worker lookup failed</span>
          <h2 className="bb-card-title">This worker inbox does not exist.</h2>
          <p className="bb-copy">Use a valid worker link from the sourcing directory or assignment response payload.</p>
        </section>
      ) : null}

      {inbox.inboxState === "approval_required" && inbox.worker ? (
        <section className="bb-inbox-layout">
          <article className="bb-settings-card bb-outline-card">
            <span className="bb-section-label">Approval required</span>
            <h2 className="bb-card-title">Approval required before BigBoss can dispatch work.</h2>
            <p className="bb-copy">
              BigBoss only assigns work to workers who are <strong>approved for assignments</strong>.
              This inbox stays read-only until screening or founder review clears this worker.
            </p>
            <ul className="bb-checklist">
              <li>
                Current status: {inbox.worker.status} — {formatWorkerStatus(inbox.worker.status)}
              </li>
              <li>Public applicants cannot skip screening.</li>
              <li>No payout eligibility exists without an accepted assignment.</li>
            </ul>
          </article>

          <aside className="bb-summary-card bb-brief-aside">
            <span className="bb-section-label">Dispatch rules</span>
            <div className="bb-metric-stack">
              <div className="bb-metric">
                <span className="bb-micro-label">Eligibility</span>
                <strong>Approved workers only</strong>
              </div>
              <div className="bb-metric">
                <span className="bb-micro-label">Worker lane</span>
                <strong>{formatLaneLabel(inbox.worker.lane)}</strong>
              </div>
            </div>
          </aside>
        </section>
      ) : null}

      {inbox.inboxState === "empty" && inbox.worker ? (
        <section className="bb-inbox-layout">
          <article className="bb-settings-card bb-outline-card">
            <span className="bb-section-label">Inbox clear</span>
            <h2 className="bb-card-title">No mission is waiting right now.</h2>
            <p className="bb-copy">
              BigBoss has your profile available for selection, but no approved brief is currently staged in your inbox.
            </p>
          </article>
          <aside className="bb-summary-card bb-brief-aside">
            <span className="bb-section-label">Readiness</span>
            <div className="bb-metric-stack">
              <div className="bb-metric">
                <span className="bb-micro-label">Status</span>
                 <strong>{formatWorkerStatus(inbox.worker.status)}</strong>
              </div>
              <div className="bb-metric">
                <span className="bb-micro-label">Dispatch state</span>
                <strong>Standing by</strong>
              </div>
            </div>
          </aside>
        </section>
      ) : null}

      {inbox.currentAssignment ? (
        <section className="bb-inbox-layout">
          <article className="bb-task-card bb-mission-card">
            <div className="bb-inline-meta">
              <span className="bb-badge" data-tone={inbox.inboxState === "accepted" ? "success" : "warning"}>
                {inbox.inboxState === "accepted" ? "Accepted · active" : "Awaiting response"}
              </span>
              <span className="bb-badge">
                {artifactLabels[inbox.currentAssignment.task_payload.expected_artifact_type]}
              </span>
            </div>
            <h2 className="bb-card-title">{inbox.currentAssignment.task_payload.title}</h2>
            <p className="bb-copy">
              <strong>Why now:</strong> {inbox.currentAssignment.task_payload.why_now}
            </p>
            <div className="bb-task-meta">
              <span>
                <strong>Deadline</strong>
                <span>{formatDeadline(inbox.currentAssignment.task_payload.deadline)}</span>
              </span>
              <span>
                <strong>Budget</strong>
                <span>{formatUsd(inbox.currentAssignment.task_payload.budget_cap)}</span>
              </span>
              <span>
                <strong>Priority</strong>
                <span>{inbox.currentAssignment.task_payload.priority}</span>
              </span>
            </div>
            <div>
              <span className="bb-section-label">Acceptance checklist</span>
              <ul className="bb-checklist">
                {inbox.currentAssignment.task_payload.acceptance_checklist.map((item: string) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
             {inbox.inboxState === "accepted" ? (
               <div className="bb-form-stack">
                 <p className="bb-success-banner" role="status">
                   Accepted · BigBoss has locked this brief active. Submission handling is now open.
                 </p>
                 {submissionWorkspaceState === "preparing" ? (
                   <p className="bb-copy" role="status">
                     BigBoss is preparing the submission workspace handoff.
                   </p>
                 ) : null}
                 {submissionWorkspaceState === "error" ? (
                   <p className="bb-error-banner" role="status">
                     BigBoss accepted this mission, but the submission workspace is still warming up. Refresh and try again.
                   </p>
                 ) : null}
                 {inbox.worker && submissionWorkspaceState === "ready" ? (
                   <a className="bb-button" href={`/worker/${inbox.worker.id}/submission`}>
                     Open submission workspace
                   </a>
                 ) : null}
               </div>
            ) : (
              <div className="bb-action-row bb-action-row--split">
                <button
                  className="bb-button"
                  type="button"
                  disabled={!isHydrated || pendingDecision !== null}
                  onClick={() => handleDecision("accept")}
                >
                  {pendingDecision === "accept" ? "Accepting…" : isHydrated ? "Accept mission" : "Loading…"}
                </button>
                <button
                  className="bb-button-secondary"
                  type="button"
                  disabled={!isHydrated || pendingDecision !== null}
                  onClick={() => handleDecision("decline")}
                >
                  {pendingDecision === "decline" ? "Declining…" : isHydrated ? "Decline mission" : "Loading…"}
                </button>
              </div>
            )}
          </article>

          <aside className="bb-summary-card bb-brief-aside">
            <span className="bb-section-label">Dispatch frame</span>
            <div className="bb-metric-stack">
              <div className="bb-metric">
                <span className="bb-micro-label">Assigned</span>
                <strong>{formatDeadline(inbox.currentAssignment.assignedAt)}</strong>
              </div>
              <div className="bb-metric">
                <span className="bb-micro-label">Response state</span>
                <strong>{formatAssignmentStatus(inbox.currentAssignment.status)}</strong>
              </div>
              <div className="bb-metric">
                <span className="bb-micro-label">Public-lane rule</span>
                <strong>One active task at a time</strong>
              </div>
            </div>
          </aside>
        </section>
      ) : null}
    </div>
  );
}
