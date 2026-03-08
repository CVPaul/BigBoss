"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { artifactTypeLabels, pauseModeOptions } from "@/features/onboarding/constants";

type FormErrors = Partial<Record<
  "companyName" | "startupGoal" | "dailyBudgetCapCents" | "maxPayoutPerTaskCents" | "allowedArtifactTypes" | "assignmentsPaused" | "form",
  string
>>;

const artifactTypes = ["markdown", "url"] as const;

interface FormState {
  companyName: string;
  startupGoal: string;
  dailyBudgetCapCents: string;
  maxPayoutPerTaskCents: string;
  allowedArtifactTypes: string[];
  assignmentsPaused: boolean | null;
}

const initialState: FormState = {
  companyName: "",
  startupGoal: "",
  dailyBudgetCapCents: "",
  maxPayoutPerTaskCents: "",
  allowedArtifactTypes: [],
  assignmentsPaused: null,
};

function getClientValidationErrors(formState: FormState): FormErrors {
  const nextErrors: FormErrors = {};

  if (!formState.dailyBudgetCapCents.trim()) {
    nextErrors.dailyBudgetCapCents = "Daily budget cap is required.";
  }

  if (!formState.maxPayoutPerTaskCents.trim()) {
    nextErrors.maxPayoutPerTaskCents = "Max payout per task is required.";
  }

  if (nextErrors.dailyBudgetCapCents || nextErrors.maxPayoutPerTaskCents) {
    nextErrors.form = "Add the required budget controls before continuing.";
  }

  return nextErrors;
}

export function OnboardingForm() {
  const router = useRouter();
  const [formState, setFormState] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  const summaryBudget = useMemo(() => {
    if (!formState.dailyBudgetCapCents.trim()) {
      return "No daily cap yet";
    }

    return `$${formState.dailyBudgetCapCents.trim()} / day`;
  }, [formState.dailyBudgetCapCents]);

  const summaryPayout = useMemo(() => {
    if (!formState.maxPayoutPerTaskCents.trim()) {
      return "No task cap yet";
    }

    return `$${formState.maxPayoutPerTaskCents.trim()} / task`;
  }, [formState.maxPayoutPerTaskCents]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrors({});

    const clientErrors = getClientValidationErrors(formState);

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setIsSubmitting(false);
      return;
    }

    const response = await fetch("/api/onboarding", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(formState),
    });

    const payload = (await response.json()) as {
      issues?: Array<{ field: string; message: string }>;
      error?: string;
    };

    if (!response.ok) {
      const nextErrors = (payload.issues ?? []).reduce<FormErrors>((accumulator, issue) => {
        accumulator[issue.field as keyof FormErrors] = issue.message;
        return accumulator;
      }, {});

      setErrors({
        ...nextErrors,
        form: nextErrors.form ?? "Review the highlighted fields before continuing.",
      });
      setIsSubmitting(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  function toggleArtifactType(artifactType: string) {
    setFormState((current) => ({
      ...current,
      allowedArtifactTypes: current.allowedArtifactTypes.includes(artifactType)
        ? current.allowedArtifactTypes.filter((value) => value !== artifactType)
        : [...current.allowedArtifactTypes, artifactType],
    }));
  }

  return (
    <div className="bb-form-layout">
      <section className="bb-form-card">
        <div className="bb-topbar">
          <span className="bb-kicker">Guided founder setup</span>
          <span className="bb-badge">No hidden defaults</span>
        </div>
        <h1 className="bb-section-heading">Build the first operating brief.</h1>
        <p className="bb-copy">
          Choose the goal, the spending guardrails, and the artifact rules BigBoss can work
          inside. You finish on a live starter backlog, not a blank surface.
        </p>

        <form className="bb-form" noValidate onSubmit={handleSubmit}>
          {errors.form ? (
            <div className="bb-error-banner" data-testid="onboarding-form-error" role="alert">
              {errors.form}
            </div>
          ) : null}

          <fieldset disabled={!isHydrated || isSubmitting} style={{ border: 0, margin: 0, padding: 0 }}>
            <div className="bb-field">
              <label htmlFor="companyName">Company name</label>
              <input
                id="companyName"
                name="companyName"
                aria-invalid={Boolean(errors.companyName)}
                value={formState.companyName}
                onChange={(event) =>
                  setFormState((current) => ({ ...current, companyName: event.target.value }))
                }
                placeholder="Acme Indie"
              />
              <span className="bb-field-hint">Single-company MVP. Name the founder-run startup.</span>
              {errors.companyName ? (
                <span className="bb-error" data-testid="companyName-error">
                  {errors.companyName}
                </span>
              ) : null}
            </div>

            <div className="bb-field">
              <label htmlFor="startupGoal">Startup goal</label>
              <textarea
                id="startupGoal"
                name="startupGoal"
                aria-invalid={Boolean(errors.startupGoal)}
                value={formState.startupGoal}
                onChange={(event) =>
                  setFormState((current) => ({ ...current, startupGoal: event.target.value }))
                }
                placeholder="Publish 3 SEO articles this week and turn them into a repeatable traffic loop."
              />
              <span className="bb-field-hint">
                BigBoss uses this goal to generate the first 3 backlog tasks.
              </span>
              {errors.startupGoal ? (
                <span className="bb-error" data-testid="startupGoal-error">
                  {errors.startupGoal}
                </span>
              ) : null}
            </div>

            <div className="bb-form-grid">
              <div className="bb-field">
                <label htmlFor="dailyBudgetCapCents">Daily budget cap ($)</label>
                <input
                  id="dailyBudgetCapCents"
                  name="dailyBudgetCapCents"
                  inputMode="decimal"
                  aria-invalid={Boolean(errors.dailyBudgetCapCents)}
                  value={formState.dailyBudgetCapCents}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      dailyBudgetCapCents: event.target.value,
                    }))
                  }
                  placeholder="200"
                />
                <span className="bb-field-hint">Required. BigBoss should never infer this cap.</span>
                {errors.dailyBudgetCapCents ? (
                  <span className="bb-error" data-testid="dailyBudgetCapCents-error">
                    {errors.dailyBudgetCapCents}
                  </span>
                ) : null}
              </div>

              <div className="bb-field">
                <label htmlFor="maxPayoutPerTaskCents">Max payout per task ($)</label>
                <input
                  id="maxPayoutPerTaskCents"
                  name="maxPayoutPerTaskCents"
                  inputMode="decimal"
                  aria-invalid={Boolean(errors.maxPayoutPerTaskCents)}
                  value={formState.maxPayoutPerTaskCents}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      maxPayoutPerTaskCents: event.target.value,
                    }))
                  }
                  placeholder="60"
                />
                <span className="bb-field-hint">Required. Every starter task obeys this ceiling.</span>
                {errors.maxPayoutPerTaskCents ? (
                  <span className="bb-error" data-testid="maxPayoutPerTaskCents-error">
                    {errors.maxPayoutPerTaskCents}
                  </span>
                ) : null}
              </div>
            </div>

            <fieldset className="bb-fieldset">
              <legend>Allowed artifact types</legend>
              <div className="bb-chip-grid">
                {artifactTypes.map((artifactType) => {
                  const active = formState.allowedArtifactTypes.includes(artifactType);

                  return (
                    <button
                      key={artifactType}
                      className="bb-chip"
                      data-active={active}
                      type="button"
                      onClick={() => toggleArtifactType(artifactType)}
                      aria-pressed={active}
                    >
                      <strong>{artifactTypeLabels[artifactType]}</strong>
                      <span className="bb-inline-help">
                        {artifactType === "markdown"
                          ? "Structured written work BigBoss can verify later."
                          : "Reachable publication or proof links only."}
                      </span>
                    </button>
                  );
                })}
              </div>
              {errors.allowedArtifactTypes ? (
                <span className="bb-error" data-testid="allowedArtifactTypes-error">
                  {errors.allowedArtifactTypes}
                </span>
              ) : null}
            </fieldset>

            <fieldset className="bb-fieldset">
              <legend>Founder pause mode</legend>
              <div className="bb-radio-grid">
                {pauseModeOptions.map((option) => {
                  const active = formState.assignmentsPaused === option.value;

                  return (
                    <label key={option.title} className="bb-radio-card" data-active={active}>
                      <input
                        checked={active}
                        name="assignmentsPaused"
                        type="radio"
                        onChange={() =>
                          setFormState((current) => ({
                            ...current,
                            assignmentsPaused: option.value,
                          }))
                        }
                      />
                      <strong>{option.title}</strong>
                      <span className="bb-inline-help">{option.description}</span>
                    </label>
                  );
                })}
              </div>
              {errors.assignmentsPaused ? (
                <span className="bb-error" data-testid="assignmentsPaused-error">
                  {errors.assignmentsPaused}
                </span>
              ) : null}
            </fieldset>

            <div className="bb-action-row">
              <button className="bb-button" type="submit">
                {isSubmitting ? "Building backlog…" : "Build my first backlog"}
              </button>
              <a className="bb-button-secondary" href="#stripe-entry-point">
                Stripe setup entry point
              </a>
            </div>
          </fieldset>
        </form>
      </section>

      <aside className="bb-summary-card">
        <span className="bb-kicker">What BigBoss creates</span>
        <h2 className="bb-card-title">A starter operating system for one founder.</h2>
        <div className="bb-summary-stack">
          <div className="bb-stat">
            <span className="bb-micro-label">Daily ceiling</span>
            <span className="bb-stat-value">{summaryBudget}</span>
          </div>
          <div className="bb-stat">
            <span className="bb-micro-label">Task ceiling</span>
            <span className="bb-stat-value">{summaryPayout}</span>
          </div>
        </div>
        <div className="bb-separator" />
        <ul className="bb-checklist">
          <li>1 company record</li>
          <li>1 founder policy record</li>
          <li>3 starter tasks with why-now context and deadlines</li>
          <li>Immediate settings entry point for Stripe Connect setup and pause control</li>
        </ul>
        <div className="bb-settings-stack" id="stripe-entry-point">
          <span className="bb-micro-label">Stripe setup entry point</span>
          <div className="bb-success-banner">
            Stripe setup is intentionally staged here — once onboarding finishes, founder settings
            exposes the dedicated Stripe Connect card instead of leaving payout setup hidden.
          </div>
        </div>
      </aside>
    </div>
  );
}
