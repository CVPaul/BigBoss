import { getWorkerSourcingSnapshotFromFileStore } from "@/features/workers";
import { WorkersDashboard } from "@/features/workers/workers-dashboard";

export const dynamic = "force-dynamic";

export default async function WorkersPage() {
  const snapshot = await getWorkerSourcingSnapshotFromFileStore();

  return (
    <main style={{ minHeight: "100vh", background: "#020617", color: "#e2e8f0", padding: "3rem 1.25rem" }}>
      <section style={{ width: "min(980px, 100%)", margin: "0 auto", display: "grid", gap: "1.5rem" }}>
        <div>
          <p style={{ marginBottom: "0.5rem", color: "#38bdf8", fontWeight: 700 }}>Worker sourcing</p>
          <h1 style={{ marginTop: 0, fontSize: "clamp(2rem, 5vw, 3rem)" }}>Worker directory and applicant funnel</h1>
          <p style={{ lineHeight: 1.7, color: "#cbd5e1" }}>
            Create or edit pre-vetted worker profiles, review inbound public applicants, and keep task assignment blocked
            until a worker reaches approved_pool. This founder-operated directory also hosts the in-product payout
            connection step that unlocks payout readiness for each worker.
          </p>
        </div>
        <WorkersDashboard initialSnapshot={snapshot} />
      </section>
    </main>
  );
}
