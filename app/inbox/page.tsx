import Link from "next/link";

const accessNotes = [
  "Real worker inboxes live on individual routes under /worker/[workerId].",
  "This page is intentionally informational so it does not pretend a shared inbox exists here.",
  "Use worker sourcing first if you need to review applicants or approved workers before opening an inbox.",
];

const nextSteps = [
  {
    href: "/dashboard/workers",
    label: "Worker sourcing dashboard",
    description: "Review applicants, approved workers, and the profiles that can receive assignments.",
  },
  {
    href: "/dashboard",
    label: "Founder dashboard",
    description: "Return to the active backlog and founder-facing operating view.",
  },
  {
    href: "/apply",
    label: "Public apply page",
    description: "Open the external-facing application flow workers use before they reach the pool.",
  },
];

export default function WorkerInboxPage() {
  return (
    <main className="bb-shell">
      <section className="bb-page">
        <header className="bb-panel bb-page-header">
          <div className="bb-kicker-row">
            <span className="bb-kicker">Worker inbox access</span>
            <span className="bb-badge">Honest MVP routing</span>
          </div>
          <div style={{ display: "grid", gap: "0.9rem", maxWidth: "46rem" }}>
            <h1 className="bb-section-heading">Worker inboxes are individual routes, not a shared queue on this page.</h1>
            <p className="bb-copy" style={{ margin: 0 }}>
              BigBoss already has real worker inbox surfaces under <code style={inlineCodeStyle}>/worker/[workerId]</code>.
              This page stays as a plain access note so founders are not dropped into fake task cards, fake controls,
              or demo-only assignment copy.
            </p>
          </div>
          <div className="bb-action-row" style={{ marginTop: 0 }}>
            <Link className="bb-button" href="/dashboard/workers">
              Open worker sourcing
            </Link>
            <Link className="bb-button bb-button--ghost" href="/dashboard">
              Back to dashboard
            </Link>
          </div>
        </header>

        <section className="bb-panel" aria-labelledby="worker-inbox-access-title" style={{ display: "grid", gap: "1.5rem" }}>
          <div className="bb-kicker-row">
            <span className="bb-section-label">How access works today</span>
            <span className="bb-badge" data-tone="success">
              No placeholder inbox here
            </span>
          </div>

          <div style={layoutStyle}>
            <article className="bb-summary-card" style={{ gap: "1rem" }}>
              <div style={{ display: "grid", gap: "0.7rem" }}>
                <h2 id="worker-inbox-access-title" className="bb-card-title">
                  Open a real worker route when you have a worker ID.
                </h2>
                <p className="bb-copy" style={{ margin: 0 }}>
                  The operational inbox experience lives on each worker record. There is no shared founder-visible inbox on
                  <code style={inlineCodeStyle}> /inbox </code>
                  yet, so this route only points you toward the surfaces that actually work.
                </p>
              </div>

              <div style={routeCardStyle}>
                <span className="bb-section-label">Route pattern</span>
                <code style={routeCodeStyle}>/worker/&lt;workerId&gt;</code>
                <p style={routeHintStyle}>
                  Use a known worker record from the sourcing dashboard, then open that worker&apos;s dedicated inbox route.
                </p>
              </div>

              <div>
                <p className="bb-section-label" style={{ marginBottom: "0.45rem" }}>
                  Access notes
                </p>
                <ul className="bb-checklist" style={{ marginTop: 0 }}>
                  {accessNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            </article>

            <aside className="bb-summary-card" style={{ gap: "1rem" }}>
              <div>
                <p className="bb-section-label" style={{ marginBottom: "0.45rem" }}>
                  Meaningful next stops
                </p>
                <p className="bb-copy" style={{ margin: 0 }}>
                  If you landed here from navigation, use one of the real founder or worker-management surfaces below.
                </p>
              </div>

              <div style={{ display: "grid", gap: "0.85rem" }}>
                {nextSteps.map((step) => (
                  <Link key={step.href} className="bb-task-card" href={step.href} style={nextStepCardStyle}>
                    <span className="bb-section-label">{step.label}</span>
                    <span style={nextStepDescriptionStyle}>{step.description}</span>
                  </Link>
                ))}
              </div>
            </aside>
          </div>
        </section>
      </section>
    </main>
  );
}

const layoutStyle = {
  display: "grid",
  gap: "1.5rem",
  gridTemplateColumns: "minmax(0, 1.3fr) minmax(18rem, 0.95fr)",
};

const routeCardStyle = {
  background: "rgba(255, 255, 255, 0.035)",
  border: "1px solid rgba(134, 200, 188, 0.24)",
  borderRadius: "20px",
  display: "grid",
  gap: "0.6rem",
  padding: "1rem",
};

const routeCodeStyle = {
  color: "#f4efe6",
  fontFamily: 'var(--bb-display-font)',
  fontSize: "1.4rem",
  lineHeight: 1.1,
};

const routeHintStyle = {
  color: "rgba(244, 239, 230, 0.7)",
  lineHeight: 1.55,
  margin: 0,
};

const inlineCodeStyle = {
  background: "rgba(255, 255, 255, 0.08)",
  borderRadius: "0.45rem",
  padding: "0.12rem 0.4rem",
};

const nextStepCardStyle = {
  display: "grid",
  gap: "0.45rem",
  padding: "1rem",
  textDecoration: "none",
};

const nextStepDescriptionStyle = {
  color: "rgba(244, 239, 230, 0.78)",
  lineHeight: 1.55,
};
