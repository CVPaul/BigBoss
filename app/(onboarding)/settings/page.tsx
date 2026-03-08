import Link from "next/link";
import { redirect } from "next/navigation";

import { PauseToggle } from "@/features/onboarding/components/pause-toggle";
import { formatUsd, onboardingService } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const state = await onboardingService.getState();

  if (!state.company || !state.founderPolicy) {
    redirect("/onboarding");
  }

  return (
    <main className="bb-shell">
      <div className="bb-page">
        <header className="bb-page-header bb-panel">
          <div className="bb-nav-row">
            <span className="bb-kicker">Founder settings</span>
            <div className="bb-nav">
              <Link href="/">Home</Link>
              <Link href="/dashboard">Dashboard</Link>
              <Link aria-current="page" href="/settings">
                Settings
              </Link>
            </div>
          </div>
          <h1 className="bb-section-heading">Policy controls stay one click away.</h1>
          <p className="bb-copy">
            Adjust pause mode here, then open the worker directory when you need to connect payouts for a specific
            worker inside BigBoss.
          </p>
        </header>

        <div className="bb-settings-layout">
          <section className="bb-settings-card">
            <span className="bb-kicker">Pause mode</span>
            <h2 className="bb-card-title">Control whether BigBoss is allowed to move.</h2>
            <PauseToggle initialPaused={state.founderPolicy.assignmentsPaused} />
          </section>

          <aside className="bb-settings-stack">
            <section className="bb-settings-card" id="stripe-connect">
              <span className="bb-kicker">In-product payout connect</span>
              <h2 className="bb-card-title">Connect each worker&apos;s payout account before marking them payout-ready.</h2>
              <p className="bb-copy">
                BigBoss now hosts a narrow founder-operated payout connect step in the worker directory. Use that
                in-product flow to attach a worker Stripe account and unlock payout creation.
              </p>
              <div className="bb-action-row">
                <Link className="bb-button" href="/dashboard/workers">
                  Open worker payout setup
                </Link>
              </div>
              <p className="bb-copy" style={{ margin: 0 }}>
                Workers stay blocked from payout creation until this in-app connection state is present.
              </p>
            </section>

            <section className="bb-settings-card">
              <span className="bb-kicker">Policy snapshot</span>
              <h2 className="bb-card-title">Current operating caps</h2>
              <div className="bb-settings-stack">
                <div className="bb-detail-row">
                  <span className="bb-micro-label">Daily budget</span>
                  <strong>{formatUsd(state.founderPolicy.dailyBudgetCapCents)}</strong>
                </div>
                <div className="bb-detail-row">
                  <span className="bb-micro-label">Max payout / task</span>
                  <strong>{formatUsd(state.founderPolicy.maxPayoutPerTaskCents)}</strong>
                </div>
                <div className="bb-detail-row">
                  <span className="bb-micro-label">Allowed artifacts</span>
                  <strong>{state.founderPolicy.allowedArtifactTypes.join(", ")}</strong>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
