"use client";

import { useEffect, useMemo, useState } from "react";

import type { WorkerSourcingSnapshot } from "@/features/workers/types";

const inputStyle = {
  width: "100%",
  borderRadius: "10px",
  border: "1px solid #334155",
  background: "#020617",
  color: "#e2e8f0",
  padding: "0.75rem 0.9rem",
  font: "inherit",
} satisfies React.CSSProperties;

type BannerState = {
  type: "idle" | "success" | "error";
  message: string;
};

export function WorkersDashboard({ initialSnapshot }: { initialSnapshot: WorkerSourcingSnapshot }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [banner, setBanner] = useState<BannerState>({ type: "idle", message: "" });

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  const preVettedWorkers = useMemo(
    () => snapshot.workers.filter((worker) => worker.lane === "pre_vetted"),
    [snapshot.workers],
  );

  async function refreshSnapshot() {
    const response = await fetch("/api/workers", { cache: "no-store" });
    const result = (await response.json()) as WorkerSourcingSnapshot;
    setSnapshot(result);
  }

  async function handleCreateWorker(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner({ type: "idle", message: "" });

    const response = await fetch("/api/workers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())),
    });

    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      setBanner({ type: "error", message: result.error ?? "Worker creation failed." });
      return;
    }

    event.currentTarget.reset();
    await refreshSnapshot();
    setBanner({ type: "success", message: "Pre-vetted worker saved." });
  }

  async function handleUpdateWorker(workerId: string, event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner({ type: "idle", message: "" });

    const response = await fetch(`/api/workers/${workerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())),
    });

    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      setBanner({ type: "error", message: result.error ?? "Worker update failed." });
      return;
    }

    await refreshSnapshot();
    setBanner({ type: "success", message: "Worker updated." });
  }

  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      {banner.type !== "idle" ? (
        <p
          role="status"
          style={{
            margin: 0,
            borderRadius: "12px",
            padding: "0.85rem 1rem",
            background: banner.type === "success" ? "rgba(22, 163, 74, 0.16)" : "rgba(239, 68, 68, 0.16)",
            color: banner.type === "success" ? "#86efac" : "#fecaca",
          }}
        >
          {banner.message}
        </p>
      ) : null}

      <section style={{ border: "1px solid #1e293b", borderRadius: "20px", padding: "1.25rem", background: "#0f172a" }}>
        <h2 style={{ marginTop: 0 }}>Add pre-vetted worker</h2>
        <form onSubmit={handleCreateWorker} style={{ display: "grid", gap: "0.9rem" }}>
          <input name="displayName" placeholder="Display name" style={inputStyle} disabled={!isHydrated} />
          <input name="email" type="email" placeholder="Email" style={inputStyle} disabled={!isHydrated} />
          <input name="skillTagsText" placeholder="content writer, seo" style={inputStyle} disabled={!isHydrated} />
          <textarea
            name="sampleUrlsText"
            rows={2}
            placeholder="https://example.com/sample"
            style={{ ...inputStyle, resize: "vertical" }}
            disabled={!isHydrated}
          />
          <input name="stripeAccountId" placeholder="acct_1234 (optional)" style={inputStyle} disabled={!isHydrated} />
          <input name="rateUsd" type="number" min="1" step="1" placeholder="Rate in USD/hour" style={inputStyle} disabled={!isHydrated} />
          <input
            name="availabilityHoursPerWeek"
            type="number"
            min="1"
            step="1"
            placeholder="Availability hours/week"
            style={inputStyle}
            disabled={!isHydrated}
          />
          <select name="status" style={inputStyle} defaultValue="approved_pool" disabled={!isHydrated}>
            <option value="approved_pool">approved_pool</option>
            <option value="active">active</option>
            <option value="suspended">suspended</option>
            <option value="rejected">rejected</option>
          </select>
          <button
            type="submit"
            disabled={!isHydrated}
            style={{ borderRadius: "999px", border: 0, padding: "0.85rem 1rem", background: "#38bdf8", color: "#0f172a", fontWeight: 700, cursor: !isHydrated ? "not-allowed" : "pointer" }}
          >
            {isHydrated ? "Save worker" : "Loading form…"}
          </button>
        </form>
      </section>

      <section style={{ display: "grid", gap: "1rem" }}>
        <h2 style={{ margin: 0 }}>Pre-vetted directory</h2>
        {preVettedWorkers.length === 0 ? <p style={{ margin: 0 }}>No pre-vetted workers yet.</p> : null}
        {preVettedWorkers.map((worker) => (
          <form
            key={worker.id}
            onSubmit={(event) => handleUpdateWorker(worker.id, event)}
            style={{
              display: "grid",
              gap: "0.75rem",
              border: "1px solid #1e293b",
              borderRadius: "20px",
              padding: "1rem",
              background: "#0f172a",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "center" }}>
              <strong>{worker.displayName}</strong>
              <span>{worker.canReceiveTasks ? "Eligible for task assignment" : "Blocked until approved_pool"}</span>
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: "14px",
                padding: "0.85rem 1rem",
                background: "rgba(15, 23, 42, 0.75)",
                border: "1px solid #1e293b",
              }}
            >
              <div style={{ display: "grid", gap: "0.2rem" }}>
                <span style={{ color: "#94a3b8", fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Payout connection
                </span>
                <strong>
                  {worker.payoutConnected ? "Connected and payout-ready" : "Not connected and not payout-ready"}
                </strong>
                <span style={{ color: "#cbd5e1", fontSize: "0.95rem" }}>
                  {worker.stripeAccountId ? `Stripe account ${worker.stripeAccountId}` : "No Stripe account connected yet."}
                </span>
                <span style={{ color: worker.payoutReady ? "#86efac" : "#fca5a5", fontSize: "0.92rem" }}>
                  {worker.payoutReady ? "Payout ready" : "Payout not ready"}
                </span>
              </div>
            </div>
             <input name="displayName" defaultValue={worker.displayName} style={inputStyle} disabled={!isHydrated} />
             <input name="email" type="email" defaultValue={worker.email} style={inputStyle} disabled={!isHydrated} />
             <input name="skillTagsText" defaultValue={worker.skillTags.join(", ")} style={inputStyle} disabled={!isHydrated} />
              <textarea
                name="sampleUrlsText"
                rows={2}
                defaultValue={worker.sampleUrls.join("\n")}
                style={{ ...inputStyle, resize: "vertical" }}
                disabled={!isHydrated}
              />
              <input
                name="stripeAccountId"
                defaultValue={worker.stripeAccountId ?? ""}
                placeholder="acct_1234 (optional)"
                style={inputStyle}
                disabled={!isHydrated}
              />
              <input name="rateUsd" type="number" min="1" step="1" defaultValue={Math.round(worker.rateCents / 100)} style={inputStyle} disabled={!isHydrated} />
             <input
               name="availabilityHoursPerWeek"
               type="number"
              min="1"
               step="1"
               defaultValue={Number.parseInt(worker.availability ?? "0", 10) || 10}
               style={inputStyle}
               disabled={!isHydrated}
             />
             <select name="status" defaultValue={worker.status} style={inputStyle} disabled={!isHydrated}>
               <option value="approved_pool">approved_pool</option>
               <option value="active">active</option>
               <option value="suspended">suspended</option>
               <option value="rejected">rejected</option>
             </select>
             <button
               type="submit"
               disabled={!isHydrated}
               style={{ borderRadius: "999px", border: 0, padding: "0.75rem 1rem", background: "#22c55e", color: "#052e16", fontWeight: 700, cursor: !isHydrated ? "not-allowed" : "pointer" }}
             >
               {isHydrated ? "Update worker" : "Loading form…"}
             </button>
           </form>
        ))}
      </section>

      <section style={{ display: "grid", gap: "1rem" }}>
        <h2 style={{ margin: 0 }}>Inbound public applicants</h2>
        {snapshot.applications.length === 0 ? <p style={{ margin: 0 }}>No public applicants yet.</p> : null}
        {snapshot.applications.map((application) => (
          <article
            key={application.id}
            style={{ border: "1px solid #1e293b", borderRadius: "20px", padding: "1rem", background: "#0f172a" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "center" }}>
              <strong>{application.applicantName}</strong>
              <span>{application.status}</span>
            </div>
            <p style={{ marginBottom: "0.35rem" }}>{application.applicantEmail}</p>
            <p style={{ marginTop: 0, color: "#cbd5e1" }}>{application.skillTags.join(", ")}</p>
            <p style={{ margin: 0 }}>{application.canReceiveTasks ? "Eligible for task assignment" : "Blocked until approved_pool"}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
