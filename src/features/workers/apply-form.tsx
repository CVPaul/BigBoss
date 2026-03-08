"use client";

import { useEffect, useState } from "react";

type SubmissionState = {
  type: "idle" | "success" | "error";
  message: string;
};

const inputStyle = {
  width: "100%",
  borderRadius: "12px",
  border: "1px solid #334155",
  background: "#020617",
  color: "#e2e8f0",
  padding: "0.85rem 1rem",
  font: "inherit",
} satisfies React.CSSProperties;

export function ApplyForm() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [submissionState, setSubmissionState] = useState<SubmissionState>({
    type: "idle",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setIsSubmitting(true);
    setSubmissionState({ type: "idle", message: "" });

    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    try {
      const response = await fetch("/api/apply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json()) as { error?: string; status?: string; eligibility?: string };

      if (!response.ok) {
        setSubmissionState({
          type: "error",
          message: result.error ?? "Application failed. Please try again.",
        });
        return;
      }

      form.reset();
      setSubmissionState({
        type: "success",
        message: `Application saved with status ${result.status}. ${result.eligibility ?? ""}`.trim(),
      });
    } catch {
      setSubmissionState({
        type: "error",
        message: "Application failed. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: "1rem" }}>
      <div style={{ display: "grid", gap: "0.5rem" }}>
        <label htmlFor="applicantName">Full name</label>
        <input id="applicantName" name="applicantName" style={inputStyle} disabled={!isHydrated || isSubmitting} />
      </div>

      <div style={{ display: "grid", gap: "0.5rem" }}>
        <label htmlFor="applicantEmail">Email</label>
        <input id="applicantEmail" name="applicantEmail" type="email" style={inputStyle} disabled={!isHydrated || isSubmitting} />
      </div>

      <div style={{ display: "grid", gap: "0.5rem" }}>
        <label htmlFor="profileSummary">Profile summary</label>
        <textarea
          id="profileSummary"
          name="profileSummary"
          rows={4}
          style={{ ...inputStyle, resize: "vertical" }}
          placeholder="Summarize your content background, niches, and how you ship work."
          disabled={!isHydrated || isSubmitting}
        />
      </div>

      <div style={{ display: "grid", gap: "0.5rem" }}>
        <label htmlFor="skillTagsText">Skill tags</label>
        <input
          id="skillTagsText"
          name="skillTagsText"
          style={inputStyle}
          placeholder="content writer, seo, editing"
          disabled={!isHydrated || isSubmitting}
        />
      </div>

      <div style={{ display: "grid", gap: "0.5rem" }}>
        <label htmlFor="desiredRateUsd">Rate (USD/hour)</label>
        <input
          id="desiredRateUsd"
          name="desiredRateUsd"
          type="number"
          min="1"
          step="1"
          style={inputStyle}
          disabled={!isHydrated || isSubmitting}
        />
      </div>

      <div style={{ display: "grid", gap: "0.5rem" }}>
        <label htmlFor="availabilityHoursPerWeek">Availability (hours/week)</label>
        <input
          id="availabilityHoursPerWeek"
          name="availabilityHoursPerWeek"
          type="number"
          min="1"
          step="1"
          style={inputStyle}
          disabled={!isHydrated || isSubmitting}
        />
      </div>

      <div style={{ display: "grid", gap: "0.5rem" }}>
        <label htmlFor="sampleUrlsText">Sample URLs</label>
        <textarea
          id="sampleUrlsText"
          name="sampleUrlsText"
          rows={3}
          style={{ ...inputStyle, resize: "vertical" }}
          placeholder="https://example.com/article-1"
          disabled={!isHydrated || isSubmitting}
        />
      </div>

      {submissionState.type !== "idle" ? (
        <p
          role="status"
          style={{
            margin: 0,
            borderRadius: "12px",
            padding: "0.85rem 1rem",
            background: submissionState.type === "success" ? "rgba(22, 163, 74, 0.16)" : "rgba(239, 68, 68, 0.16)",
            color: submissionState.type === "success" ? "#86efac" : "#fecaca",
          }}
        >
          {submissionState.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!isHydrated || isSubmitting}
        style={{
          borderRadius: "999px",
          border: 0,
          padding: "0.95rem 1.25rem",
          background: "#38bdf8",
          color: "#0f172a",
          fontWeight: 700,
          cursor: !isHydrated || isSubmitting ? "not-allowed" : "pointer",
        }}
      >
        {!isHydrated ? "Loading form…" : isSubmitting ? "Submitting…" : "Apply to BigBoss"}
      </button>
    </form>
  );
}
