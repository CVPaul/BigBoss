import { ApplyForm } from "@/features/workers/apply-form";

export const dynamic = "force-dynamic";

export default function ApplyPage() {
  return (
    <main style={{ minHeight: "100vh", background: "#020617", color: "#e2e8f0", padding: "3rem 1.25rem" }}>
      <section style={{ width: "min(760px, 100%)", margin: "0 auto", display: "grid", gap: "1.5rem" }}>
        <div>
          <p style={{ marginBottom: "0.5rem", color: "#38bdf8", fontWeight: 700 }}>Inbound-only sourcing lane</p>
          <h1 style={{ marginTop: 0, fontSize: "clamp(2rem, 5vw, 3rem)" }}>Apply to BigBoss</h1>
          <p style={{ lineHeight: 1.7, color: "#cbd5e1" }}>
            BigBoss only accepts inbound public applicants in v1. Share content skills, rate, weekly availability,
            and URL samples so the deterministic screener can route you into approved_pool, pending_review, or rejected.
          </p>
        </div>
        <section style={{ border: "1px solid #1e293b", borderRadius: "24px", padding: "1.5rem", background: "#0f172a" }}>
          <ApplyForm />
        </section>
      </section>
    </main>
  );
}
