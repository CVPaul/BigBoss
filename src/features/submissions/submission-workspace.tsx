"use client";

import { useEffect, useMemo, useState } from "react";

import type { VerificationStatus } from "@/domain";
import type { SubmissionWorkspaceView } from "./types";

type BannerState = {
  type: "idle" | "success" | "error";
  message: string;
};

const artifactLabels = {
  markdown: "Markdown brief",
  url: "Published URL",
} as const;

const workspaceStateLabels = {
  ready: "Ready for submission",
  completed: "Verification complete",
  retry_blocked: "Retry limit reached",
  assignment_unavailable: "Assignment unavailable",
  worker_not_found: "Worker not found",
} as const;

const verificationStatusLabels = {
  passed: "Passed",
  needs_rework: "Needs rework",
  failed: "Failed",
} as const;

function clearBannerIfNeeded(currentBanner: BannerState, setBanner: (value: BannerState) => void) {
  if (currentBanner.type !== "idle") {
    setBanner({ type: "idle", message: "" });
  }
}

function formatVerificationStatus(status: VerificationStatus | "unknown") {
  if (status === "unknown") {
    return "unknown";
  }

  return verificationStatusLabels[status] ?? status.replace(/_/g, " ");
}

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

export function SubmissionWorkspace({ initialWorkspace }: { initialWorkspace: SubmissionWorkspaceView }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [artifactType, setArtifactType] = useState<"markdown" | "url">(
    initialWorkspace.assignment?.task_payload.expected_artifact_type ?? "markdown",
  );
  const [markdown, setMarkdown] = useState("");
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [banner, setBanner] = useState<BannerState>({ type: "idle", message: "" });

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    setWorkspace(initialWorkspace);
    setArtifactType(initialWorkspace.assignment?.task_payload.expected_artifact_type ?? "markdown");
    setMarkdown("");
    setUrl("");
    setPending(false);
    setBanner({ type: "idle", message: "" });
  }, [initialWorkspace]);

  const latestVerification = workspace.assignment?.latest_submission?.verification ?? null;
  const reasonLines = useMemo(() => latestVerification?.reasons.map((reason) => reason.message) ?? [], [latestVerification]);

  async function handleSubmit() {
    if (!workspace.worker || !workspace.assignment || !workspace.assignment.can_submit) {
      return;
    }

    setPending(true);
    setBanner({ type: "idle", message: "" });

    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          assignmentId: workspace.assignment.id,
          workerId: workspace.worker.id,
          artifactType,
          markdown: artifactType === "markdown" ? markdown : undefined,
          url: artifactType === "url" ? url : undefined,
        }),
      });
      const result = (await response.json()) as { workspace?: SubmissionWorkspaceView; error?: string };

      if (!response.ok || !result.workspace) {
        setBanner({ type: "error", message: result.error ?? "BigBoss could not verify this submission." });
        return;
      }

      setWorkspace(result.workspace);
      setBanner({
        type: "success",
        message: `Verification finished with status ${formatVerificationStatus(result.workspace.assignment?.latest_submission?.verification.status ?? "unknown")}.`,
      });
    } catch {
      setBanner({ type: "error", message: "BigBoss could not verify this submission." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="bb-page">
      <header className="bb-page-header bb-panel">
        <div className="bb-nav-row">
          <div>
            <span className="bb-kicker">Submission intake</span>
            <h1 className="bb-section-heading">Verification workspace</h1>
          </div>
          <div className="bb-inline-meta">
            {workspace.worker ? <span className="bb-badge">{workspace.worker.displayName}</span> : null}
            {workspace.companyName ? <span className="bb-badge">Company {workspace.companyName}</span> : null}
          </div>
        </div>
        <p className="bb-copy">
          Submit a markdown brief or published URL only. BigBoss runs the same checks every time
          and explains what needs attention.
        </p>
      </header>

      {banner.type !== "idle" ? (
        <p className={banner.type === "error" ? "bb-error-banner" : "bb-success-banner"} role="status">
          {banner.message}
        </p>
      ) : null}

      {workspace.workspaceState === "worker_not_found" ? (
        <section className="bb-settings-card bb-outline-card">
          <h2 className="bb-card-title">Worker not found</h2>
          <p className="bb-copy">Use a valid worker route from an accepted assignment payload.</p>
        </section>
      ) : null}

      {workspace.workspaceState === "assignment_unavailable" ? (
        <section className="bb-settings-card bb-outline-card">
          <h2 className="bb-card-title">No accepted assignment is ready for submission.</h2>
          <p className="bb-copy">A worker must accept a mission before this workspace unlocks.</p>
        </section>
      ) : null}

      {workspace.assignment ? (
        <section className="bb-inbox-layout">
          <article className="bb-task-card bb-mission-card">
            <div className="bb-inline-meta">
              <span className="bb-badge">{artifactLabels[workspace.assignment.task_payload.expected_artifact_type]}</span>
              <span className="bb-badge" data-tone={workspace.workspaceState === "completed" ? "success" : "warning"}>
                {workspaceStateLabels[workspace.workspaceState]}
              </span>
            </div>
            <h2 className="bb-card-title">{workspace.assignment.task_payload.title}</h2>
            <p className="bb-copy">
              <strong>Why now:</strong> {workspace.assignment.task_payload.why_now}
            </p>
            <div className="bb-task-meta">
              <span>
                <strong>Deadline</strong>
                <span>{formatDeadline(workspace.assignment.task_payload.deadline)}</span>
              </span>
              <span>
                <strong>Budget</strong>
                <span>{formatUsd(workspace.assignment.task_payload.budget_cap)}</span>
              </span>
              <span>
                <strong>Attempt</strong>
                <span>{workspace.assignment.attempt_number} / {workspace.assignment.max_attempts}</span>
              </span>
            </div>
            <div>
              <span className="bb-section-label">Acceptance checklist</span>
              <ul className="bb-checklist">
                {workspace.assignment.task_payload.acceptance_checklist.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <span className="bb-section-label">Verification gates</span>
              <ul className="bb-checklist">
                <li>Allowed delivery: {artifactLabels[workspace.assignment.task_payload.verification_rules.expectedArtifactType]}</li>
                <li>Markdown minimum length: {workspace.assignment.task_payload.verification_rules.markdown.minimumCharacters} characters</li>
                <li>URL minimum length: {workspace.assignment.task_payload.verification_rules.url.minimumCharacters} characters</li>
                <li>Required keywords: {workspace.assignment.task_payload.verification_rules.markdown.requiredKeywords.join(", ") || "none"}</li>
              </ul>
            </div>

            {workspace.assignment.can_submit ? (
              <div className="bb-form-stack">
                <label className="bb-field">
                  <span className="bb-field-label">Artifact type</span>
                  <select
                    value={artifactType}
                    disabled={!isHydrated || pending}
                    onChange={(event) => {
                      clearBannerIfNeeded(banner, setBanner);
                      setArtifactType(event.target.value as "markdown" | "url");
                    }}
                  >
                    <option value="markdown">Markdown brief</option>
                    <option value="url">Published URL</option>
                  </select>
                </label>

                {artifactType === "markdown" ? (
                  <label className="bb-field">
                    <span className="bb-field-label">Markdown artifact</span>
                      <textarea
                        value={markdown}
                        disabled={!isHydrated || pending}
                        onChange={(event) => {
                          clearBannerIfNeeded(banner, setBanner);
                          setMarkdown(event.target.value);
                        }}
                        rows={12}
                      />
                  </label>
                ) : (
                  <label className="bb-field">
                    <span className="bb-field-label">Published URL</span>
                      <input
                        type="url"
                        value={url}
                        disabled={!isHydrated || pending}
                        onChange={(event) => {
                          clearBannerIfNeeded(banner, setBanner);
                          setUrl(event.target.value);
                        }}
                      />
                  </label>
                )}

                <button className="bb-button" type="button" disabled={!isHydrated || pending} onClick={handleSubmit}>
                  {pending ? "Verifying…" : isHydrated ? "Submit for verification" : "Loading…"}
                </button>
              </div>
            ) : (
              <p className="bb-error-banner" role="status">
                {workspace.workspaceState === "retry_blocked"
                  ? "Max retry policy reached. BigBoss marked this assignment failed."
                  : "This assignment is complete and no longer accepts submissions."}
              </p>
            )}
          </article>

          <aside className="bb-summary-card bb-brief-aside">
            <span className="bb-section-label">Latest verification</span>
            {latestVerification ? (
              <>
                <div className="bb-metric-stack">
                  <div className="bb-metric">
                    <span className="bb-micro-label">Status</span>
                    <strong>{verificationStatusLabels[latestVerification.status]}</strong>
                  </div>
                  <div className="bb-metric">
                    <span className="bb-micro-label">Payout eligibility</span>
                    <strong>{latestVerification.payout_eligible ? "Eligible" : "Blocked"}</strong>
                  </div>
                </div>
                <ul className="bb-checklist">
                  {reasonLines.length > 0 ? reasonLines.map((line) => <li key={line}>{line}</li>) : <li>No issues found in the latest check.</li>}
                </ul>
              </>
            ) : (
              <p className="bb-copy">No submission verified yet.</p>
            )}
          </aside>
        </section>
      ) : null}
    </div>
  );
}
