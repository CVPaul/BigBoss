import React from "react";
import Link from "next/link";

const priorities = [
  "Founder setup ends with an actionable backlog, not an empty chat shell.",
  "Policies stay explicit: budgets, payout caps, artifact rules, and pause mode are all visible.",
  "BigBoss starts with content-led starter tasks tied directly to the founder goal.",
];

const artifactTypes = ["Markdown brief", "Published URL"];

export function HomePageContent() {
  return (
    <main className="bb-shell">
      <section className="bb-hero">
        <div className="bb-kicker-row">
          <span className="bb-kicker">BigBoss / founder control room</span>
          <span className="bb-badge">Founder onboarding</span>
        </div>
        <h1 className="bb-title">AI hires humans. The founder stays in control.</h1>
        <p className="bb-copy bb-copy--hero">
          Launch a company profile, lock policy caps, and land in a starter backlog with real
          next moves instead of a blank dashboard.
        </p>
        <div className="bb-action-row">
          <Link className="bb-button" href="/onboarding">
            Launch founder setup
          </Link>
          <Link className="bb-button bb-button--ghost" href="/dashboard">
            Review live backlog
          </Link>
          <Link className="bb-button bb-button--ghost" href="/dashboard">
            Founder dashboard
          </Link>
          <Link className="bb-button bb-button--ghost" href="/apply">
            Public apply page
          </Link>
          <Link className="bb-button bb-button--ghost" href="/dashboard/workers">
            Worker sourcing dashboard
          </Link>
          <Link className="bb-button bb-button--ghost" href="/settings">
            Founder settings
          </Link>
        </div>
      </section>

      <section className="bb-panel bb-panel--home">
        <p className="bb-section-label">What changes in this pass</p>
        <ul className="bb-bullet-list">
          {priorities.map((priority) => (
            <li key={priority}>{priority}</li>
          ))}
        </ul>
      </section>

      <section className="bb-panel bb-panel--home" aria-labelledby="founder-policy-title">
        <div
          style={{
            display: "grid",
            gap: "1.5rem",
            gridTemplateColumns: "minmax(0, 1.55fr) minmax(18rem, 0.95fr)",
          }}
        >
          <div style={{ display: "grid", gap: "1rem" }}>
            <div>
              <p className="bb-section-label">Founder onboarding / policy controls</p>
              <h2
                id="founder-policy-title"
                style={{ margin: "0.35rem 0 0.65rem", fontSize: "1.9rem", lineHeight: 1.05 }}
              >
                Set the operating rules before BigBoss drafts the first backlog.
              </h2>
              <p className="bb-copy" style={{ margin: 0, maxWidth: "42rem" }}>
                This first slice makes every startup constraint visible up front and keeps the
                MVP delivery scope explicit: markdown briefs and published URLs only.
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gap: "0.9rem",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              }}
            >
              <label style={{ display: "grid", gap: "0.45rem" }}>
                <span className="bb-section-label">Company name</span>
                <input
                  aria-label="Company name"
                  defaultValue="Northstar Labs"
                  placeholder="Acme Robotics"
                  style={fieldStyle}
                />
              </label>

              <label style={{ display: "grid", gap: "0.45rem" }}>
                <span className="bb-section-label">Daily budget</span>
                <input
                  aria-label="Daily budget"
                  defaultValue="$450 / day"
                  placeholder="$300 / day"
                  style={fieldStyle}
                />
              </label>

              <label style={{ display: "grid", gap: "0.45rem", gridColumn: "1 / -1" }}>
                <span className="bb-section-label">Startup goal</span>
                <textarea
                  aria-label="Startup goal"
                  defaultValue="Validate concierge onboarding, publish a sharper conversion brief, and create a clean founder-to-worker handoff within the next 14 days."
                  rows={4}
                  style={{ ...fieldStyle, resize: "vertical", minHeight: "7.5rem" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.45rem" }}>
                <span className="bb-section-label">Max payout per task</span>
                <input
                  aria-label="Max payout per task"
                  defaultValue="$95 hard cap"
                  placeholder="$120 max"
                  style={fieldStyle}
                />
              </label>

              <div style={{ display: "grid", gap: "0.45rem" }}>
                <span className="bb-section-label">Founder pause control</span>
                <label
                  style={{
                    ...cardStyle,
                    alignItems: "center",
                    display: "flex",
                    gap: "0.8rem",
                    justifyContent: "space-between",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>Pause auto-posting</div>
                    <div style={hintStyle}>Freeze new task publishing until you resume.</div>
                  </div>
                  <input aria-label="Pause auto-posting" type="checkbox" />
                </label>
              </div>
            </div>

            <div style={{ display: "grid", gap: "0.7rem" }}>
              <span className="bb-section-label">Allowed artifact types</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem" }}>
                {artifactTypes.map((artifact) => (
                  <label key={artifact} style={{ ...chipStyle, cursor: "pointer" }}>
                    <input defaultChecked type="checkbox" />
                    <span>{artifact}</span>
                  </label>
                ))}
              </div>
              <p style={hintStyle}>
                Only checked deliverables should be eligible for the first backlog in this
                markdown-or-URL MVP.
              </p>
            </div>
          </div>

          <aside style={{ display: "grid", gap: "1rem", alignContent: "start" }}>
            <div style={cardStyle}>
              <p className="bb-section-label" style={{ marginBottom: "0.5rem" }}>
                Policy guardrails
              </p>
              <ul className="bb-bullet-list" style={{ margin: 0 }}>
                <li>Budget and payout caps must be set before starter work appears.</li>
                <li>Delivery rules keep the first MVP limited to markdown briefs and published URLs.</li>
                <li>Pause mode gives the founder an immediate kill switch.</li>
              </ul>
            </div>

            <div style={cardStyle}>
              <p className="bb-section-label" style={{ marginBottom: "0.5rem" }}>
                Stripe setup
              </p>
              <p className="bb-copy" style={{ margin: "0 0 0.9rem" }}>
                Connect payouts before opening the first worker-facing tasks.
              </p>
              <button style={buttonStyle} type="button">
                Open Stripe setup
              </button>
              <p style={{ ...hintStyle, marginTop: "0.75rem" }}>
                Entry point only in this slice — no connection flow yet.
              </p>
            </div>

            <div style={{ ...cardStyle, borderColor: "rgba(245, 158, 11, 0.35)" }}>
              <p className="bb-section-label" style={{ marginBottom: "0.45rem" }}>
                Visible requirements
              </p>
              <p style={{ ...hintStyle, margin: 0 }}>
                Goal, budget, payout cap, and payout setup should all be confirmed before BigBoss
                generates the first backlog.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}

const fieldStyle: React.CSSProperties = {
  background: "rgba(15, 23, 42, 0.72)",
  border: "1px solid rgba(148, 163, 184, 0.22)",
  borderRadius: "0.9rem",
  color: "inherit",
  font: "inherit",
  padding: "0.95rem 1rem",
  width: "100%",
};

const cardStyle: React.CSSProperties = {
  background: "linear-gradient(180deg, rgba(15, 23, 42, 0.76), rgba(15, 23, 42, 0.52))",
  border: "1px solid rgba(148, 163, 184, 0.18)",
  borderRadius: "1.1rem",
  padding: "1rem",
};

const chipStyle: React.CSSProperties = {
  alignItems: "center",
  background: "rgba(15, 23, 42, 0.64)",
  border: "1px solid rgba(148, 163, 184, 0.18)",
  borderRadius: "999px",
  display: "inline-flex",
  gap: "0.55rem",
  padding: "0.7rem 0.9rem",
};

const buttonStyle: React.CSSProperties = {
  background: "#f8fafc",
  border: 0,
  borderRadius: "999px",
  color: "#020617",
  cursor: "pointer",
  font: "inherit",
  fontWeight: 700,
  padding: "0.85rem 1.1rem",
};

const hintStyle: React.CSSProperties = {
  color: "rgba(226, 232, 240, 0.72)",
  fontSize: "0.95rem",
  lineHeight: 1.45,
};
