export const founderSetupPayload = {
  companyName: "Acme Indie",
  startupGoal: "Publish 3 SEO articles this week",
  dailyBudgetCapCents: "200",
  maxPayoutPerTaskCents: "60",
  allowedArtifactTypes: ["markdown", "url"],
  assignmentsPaused: false,
} as const;

export const founderSetupFormValues = {
  companyName: founderSetupPayload.companyName,
  startupGoal: founderSetupPayload.startupGoal,
  dailyBudgetCapUsd: "200",
  maxPayoutPerTaskUsd: "60",
} as const;

export const preVettedWorkerSeed = {
  displayName: "Morgan Writer",
  email: "morgan.writer@bigboss.local",
  skillTags: ["content writer", "seo"],
  sampleUrls: ["https://example.com/morgan-writer"],
  rateCents: 4_500,
  availabilityHoursPerWeek: 16,
  status: "approved_pool",
} as const;

export const publicApplicantSeed = {
  applicantName: "Taylor Writer",
  applicantEmail: "taylor.writer@bigboss.local",
  profileSummary: "I write SEO-focused startup content, can handle briefs quickly, and have repeatable publishing workflow.",
  skillTags: ["content writer", "seo"],
  sampleUrls: ["https://example.com/taylor-writer"],
  desiredRateCents: 4_500,
  availabilityHoursPerWeek: 18,
} as const;

export const passingMarkdownArtifact = `
# Overview
This overview defines the highest leverage audience segment for the founder goal and explains how BigBoss can turn the work into publishable startup momentum.

# Checklist Coverage
We list three high intent content angles ranked by leverage and audience fit so the startup can pick one direction immediately.

# Primary audience
The audience is founders who need seo leverage, a repeatable content engine, and stronger audience growth.

# High intent
Angle one is seo workflow leverage. Angle two is content planning leverage. Angle three is audience conversion leverage.

# Recommendation
We recommend the best audience angle, explain why BigBoss should prioritize it this week, and connect the article directly to the founder goal.
`.repeat(3);

export const goldenPathTimeline = {
  proposalAt: "2026-03-07T09:00:00.000Z",
  applicantProposalAt: "2026-03-07T09:10:00.000Z",
  acceptedAt: "2026-03-07T09:30:00.000Z",
  submittedAt: "2026-03-07T10:00:00.000Z",
  payoutAt: "2026-03-07T10:30:00.000Z",
} as const;
