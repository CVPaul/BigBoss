import Link from "next/link";
import { redirect } from "next/navigation";

import { FounderEmergencyControls, founderService } from "@/features/founder";
import { formatUsd } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

function readFilter(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatTimestamp(value: string) {
  return new Date(value).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

export default async function FounderDashboardPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const snapshot = await founderService.getDashboardSnapshot({
    entityType: (readFilter(searchParams?.entity) as any) ?? "all",
    eventType: readFilter(searchParams?.event) ?? "all",
  });

  if (!snapshot.company || !snapshot.controls) {
    redirect("/onboarding");
  }

  return (
    <main className="bb-shell">
      <div className="bb-page bb-dashboard-page">
        <header className="bb-page-header bb-panel bb-dashboard-hero">
          <div className="bb-nav-row">
            <div>
              <span className="bb-kicker">Founder command deck</span>
              <h1 className="bb-section-heading">{snapshot.company.name}</h1>
            </div>
            <div className="bb-nav">
              <Link href="/">Home</Link>
              <Link aria-current="page" href="/dashboard">
                Dashboard
              </Link>
              <Link href="/dashboard/workers">Workers</Link>
              <Link href="/settings">Settings</Link>
            </div>
          </div>

          <div className="bb-command-grid">
            <section className="bb-command-card bb-command-card--hero">
              <span className="bb-kicker">Goal status</span>
              <h2 className="bb-card-title">{snapshot.company.startupGoal}</h2>
              <p className="bb-copy">
                BigBoss keeps the full operating loop visible: backlog pressure, worker funnel, verification outcomes, payout exposure, and the irreversible event ledger.
              </p>
              <div className="bb-inline-meta">
                <span className="bb-badge" data-tone={snapshot.goal.planningStatusTone}>
                  {snapshot.goal.planningStatusLabel}
                </span>
                <span className="bb-badge" data-tone={snapshot.controls.assignmentsPaused ? "warning" : "success"}>
                  {snapshot.controls.assignmentsPaused ? "Assignments paused" : "Assignments flowing"}
                </span>
                <span className="bb-badge" data-tone={snapshot.controls.payoutsFrozen ? "warning" : "success"}>
                  {snapshot.controls.payoutsFrozen ? "Payout freeze active" : "Payouts ready"}
                </span>
              </div>
            </section>

            <FounderEmergencyControls
              initialAssignmentsPaused={snapshot.controls.assignmentsPaused}
              initialPayoutsFrozen={snapshot.controls.payoutsFrozen}
              initialGoalArchived={snapshot.controls.goalArchived}
            />
          </div>
        </header>

        <section className="bb-dashboard-grid" aria-label="Founder summary metrics">
          <article className="bb-summary-card bb-metric-card">
            <span className="bb-kicker">Budget burn</span>
            <strong className="bb-metric-value">{formatUsd(snapshot.budget.spentTodayCents)}</strong>
            <p className="bb-copy">
              {snapshot.budget.burnPercent}% of the daily cap is spent today. {formatUsd(snapshot.budget.remainingTodayCents)} remains.
            </p>
            <div className="bb-progress">
              <span className="bb-progress-fill" style={{ width: `${snapshot.budget.burnPercent}%` }} />
            </div>
          </article>

          <article className="bb-summary-card bb-metric-card">
            <span className="bb-kicker">Pending payouts</span>
            <strong className="bb-metric-value">{snapshot.counts.pendingPayouts}</strong>
            <p className="bb-copy">
              {snapshot.controls.payoutsFrozen
                ? "Eligible work is held under founder freeze until payouts resume."
                : "Eligible verified work is ready for payout release."}
            </p>
          </article>

          <article className="bb-summary-card bb-metric-card">
            <span className="bb-kicker">Open disputes</span>
            <strong className="bb-metric-value">{snapshot.counts.openDisputes}</strong>
            <p className="bb-copy">Frozen disputes stay visible here so the founder can see operational drag instantly.</p>
          </article>

          <article className="bb-summary-card bb-metric-card">
            <span className="bb-kicker">Audit rows</span>
            <strong className="bb-metric-value">{snapshot.auditCenter.totalRows}</strong>
            <p className="bb-copy">
              Every stored event is ledgered below with entity and event filters for fast founder inspection.
            </p>
          </article>
        </section>

        <section className="bb-dashboard-grid bb-dashboard-grid--wide">
          <article className="bb-summary-card">
            <div className="bb-nav-row">
              <div>
                <span className="bb-kicker">Generated backlog</span>
                <h2 className="bb-card-title">Tasks by state</h2>
              </div>
              <span className="bb-badge">{snapshot.backlog.length} total tasks</span>
            </div>
            <div className="bb-stat-grid">
              {snapshot.counts.tasksByState.map((metric) => (
                <div className="bb-ledger-pill" key={metric.key}>
                  <span>{titleCase(metric.label)}</span>
                  <strong>{metric.count}</strong>
                </div>
              ))}
            </div>
          </article>

          <article className="bb-summary-card">
            <div className="bb-nav-row">
              <div>
                <span className="bb-kicker">Worker funnel</span>
                <h2 className="bb-card-title">Worker records vs inbound applicants</h2>
              </div>
              <Link className="bb-link" href="/dashboard/workers">
                Open worker ops
              </Link>
            </div>
            <div className="bb-summary-stack" aria-label="Worker funnel detail groups">
              <section className="bb-command-status" aria-labelledby="directory-status-heading">
                <div className="bb-command-header">
                  <span className="bb-kicker">Directory workers</span>
                  <h3 className="bb-card-title" id="directory-status-heading">
                    Worker record statuses
                  </h3>
                  <p className="bb-copy">
                    Workers already in the founder-managed directory.
                  </p>
                </div>
                <div className="bb-stat-grid">
                  {snapshot.counts.workerStatuses.map((metric) => (
                    <div className="bb-ledger-pill" key={metric.key}>
                      <div className="bb-stat">
                        <span className="bb-kicker">Worker record</span>
                        <span>{titleCase(metric.label)}</span>
                      </div>
                      <strong>{metric.count}</strong>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bb-command-status" aria-labelledby="application-status-heading">
                <div className="bb-command-header">
                  <span className="bb-kicker">Inbound applicants</span>
                  <h3 className="bb-card-title" id="application-status-heading">
                    Applicant intake statuses
                  </h3>
                  <p className="bb-copy">
                    Public applicants before they become worker records.
                  </p>
                </div>
                <div className="bb-stat-grid">
                  {snapshot.counts.applicationStatuses.map((metric) => (
                    <div className="bb-ledger-pill bb-ledger-pill--soft" key={metric.key}>
                      <div className="bb-stat">
                        <span className="bb-kicker">Inbound applicant</span>
                        <span>{titleCase(metric.label)}</span>
                      </div>
                      <strong>{metric.count}</strong>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </article>
        </section>

        <section className="bb-dashboard-grid bb-dashboard-grid--wide">
          <article className="bb-summary-card">
            <div className="bb-nav-row">
              <div>
                <span className="bb-kicker">Verification outcomes</span>
                <h2 className="bb-card-title">Quality gate results</h2>
              </div>
            </div>
            <div className="bb-stat-grid">
              {snapshot.counts.verificationOutcomes.map((metric) => (
                <div className="bb-ledger-pill" key={metric.key}>
                  <span>{titleCase(metric.label)}</span>
                  <strong>{metric.count}</strong>
                </div>
              ))}
            </div>
          </article>

          <article className="bb-summary-card">
            <div className="bb-nav-row">
              <div>
                <span className="bb-kicker">Payout status</span>
                <h2 className="bb-card-title">Release pressure</h2>
              </div>
            </div>
            <div className="bb-stat-grid">
              {snapshot.counts.payoutStatuses.map((metric) => (
                <div className="bb-ledger-pill" key={metric.key}>
                  <span>{titleCase(metric.label)}</span>
                  <strong>{metric.count}</strong>
                </div>
              ))}
            </div>
          </article>
        </section>

        <section className="bb-task-grid" aria-label="Backlog detail">
          {snapshot.backlog.map((task) => (
            <article className="bb-task-card" key={task.id}>
              <div className="bb-inline-meta">
                <span className="bb-badge">Priority {task.priority}</span>
                <span className="bb-badge">{titleCase(task.status)}</span>
              </div>
              <h2 className="bb-card-title">{task.title}</h2>
              <p className="bb-copy">
                <strong>Why now:</strong> {task.whyNow}
              </p>
              <div className="bb-task-meta">
                <span>
                  <strong>Deadline</strong>
                  <span>{new Date(task.deadline).toLocaleDateString("en-US")}</span>
                </span>
                <span>
                  <strong>Budget</strong>
                  <span>{formatUsd(task.budgetCapCents)}</span>
                </span>
              </div>
            </article>
          ))}
        </section>

        <section className="bb-summary-card bb-audit-card">
          <div className="bb-nav-row">
            <div>
              <span className="bb-kicker">Audit center</span>
              <h2 className="bb-card-title">Immutable operating log</h2>
            </div>
            <span className="bb-badge">{snapshot.auditCenter.rows.length} rows shown</span>
          </div>

          <form className="bb-audit-toolbar" method="GET">
            <label className="bb-field">
              <span>Entity type</span>
              <select defaultValue={snapshot.auditCenter.activeFilters.entityType} name="entity">
                <option value="all">All entities</option>
                {snapshot.auditCenter.availableEntityTypes.map((entityType) => (
                  <option key={entityType} value={entityType}>
                    {titleCase(entityType)}
                  </option>
                ))}
              </select>
            </label>

            <label className="bb-field">
              <span>Event type</span>
              <select defaultValue={snapshot.auditCenter.activeFilters.eventType} name="event">
                <option value="all">All events</option>
                {snapshot.auditCenter.availableEventTypes.map((eventType) => (
                  <option key={eventType} value={eventType}>
                    {titleCase(eventType)}
                  </option>
                ))}
              </select>
            </label>

            <div className="bb-action-row bb-action-row--audit">
              <button className="bb-button-secondary" type="submit">
                Apply filters
              </button>
              <Link className="bb-link" href="/dashboard">
                Reset
              </Link>
            </div>
          </form>

          <div className="bb-ledger">
            {snapshot.auditCenter.rows.length === 0 ? (
              <div className="bb-empty">No audit rows matched the selected filters.</div>
            ) : (
              snapshot.auditCenter.rows.map((row) => (
                <article className="bb-ledger-row" key={row.id}>
                  <div className="bb-ledger-meta">
                    <span className="bb-badge">{titleCase(row.entityType)}</span>
                    <span className="bb-badge">{titleCase(row.eventType)}</span>
                    <span className="bb-badge">{titleCase(row.source)}</span>
                  </div>
                  <div className="bb-ledger-main">
                    <strong>{row.entityId}</strong>
                    <span>
                      {titleCase(row.actorType)} · {row.actorId} · {formatTimestamp(row.createdAt)}
                    </span>
                  </div>
                  <pre className="bb-audit-payload">{JSON.stringify(row.payload, null, 2)}</pre>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
