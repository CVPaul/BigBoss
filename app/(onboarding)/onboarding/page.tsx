import Link from "next/link";
import { redirect } from "next/navigation";

import { OnboardingForm } from "@/features/onboarding/components/onboarding-form";
import { onboardingService } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  if (await onboardingService.hasCompletedOnboarding()) {
    redirect("/dashboard");
  }

  return (
    <main className="bb-shell">
      <div className="bb-page">
        <header className="bb-page-header bb-panel">
          <div className="bb-nav-row">
            <span className="bb-kicker">Founder onboarding</span>
            <div className="bb-nav">
              <Link href="/">Home</Link>
            </div>
          </div>
          <h1 className="bb-section-heading">Shape the first week before BigBoss shapes the work.</h1>
          <p className="bb-copy">
            This setup captures the real policy edges up front: budget cap, payout ceiling,
            artifact boundaries, and whether the company starts live or paused.
          </p>
        </header>

        <OnboardingForm />
      </div>
    </main>
  );
}
