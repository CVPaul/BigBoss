# BigBoss

[中文说明 / Chinese README](./README.zh-CN.md)

BigBoss is a narrow MVP where **AI hires humans** and **proactively assigns work to humans**.

This repo is intentionally not a broad agent framework. It is a single-company web app for a solo founder or a small 3–5 person startup team. The current business loop is content-led startup execution: founder setup → proactive backlog generation → worker sourcing → assignment → submission verification → payout gating → audit and emergency controls.

## What BigBoss does

- Founder setup ends with an actionable backlog instead of an empty chat.
- BigBoss turns one startup goal into starter tasks with `why_now`, deadline, budget, and acceptance checklist.
- BigBoss supports two worker lanes:
  - pre-vetted workers managed in the founder directory
  - inbound public applicants from `/apply`
- Workers can accept tasks, submit markdown or URL artifacts, and receive deterministic verification results.
- Payouts are gated by verification, founder policy, and worker payout-connect readiness.
- Founders can pause assignments, freeze payouts, inspect audit history, and manage goal/archive state.

## Product scope

This MVP is intentionally narrow.

- One company
- One founder operator
- One web app
- One content-led startup loop
- Artifact types limited to:
  - Markdown brief
  - Published URL

Out of scope for this repo state:

- multi-tenant SaaS
- marketplace scraping or outbound recruiting bots
- arbitrary file uploads
- broad agent/plugin platform behavior

## Tech stack

- Next.js 13 App Router
- TypeScript
- Prisma
- PostgreSQL (required env is validated)
- Vitest
- Playwright
- Stripe SDK
- Zod

## Prerequisites

- Node.js 20 preferred (CI uses Node 20)
- npm
- Python 3 (used by `scripts/demo/assemble-video.py` during demo replay video generation)
- PostgreSQL URL available via `DATABASE_URL`

## Required environment variables

Copy from `.env.example`:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/bigboss"
STRIPE_SECRET_KEY="sk_test_bootstrap"
```

The app validates these values in `src/env.ts` and startup fails if they are missing or invalid.

## Quick start

Install dependencies:

```bash
npm install
```

Start the app:

```bash
npm run dev
```

Health check:

```bash
curl -s http://127.0.0.1:3000/api/health
```

Expected response:

```json
{ "status": "ok" }
```

## Core npm scripts

Development:

```bash
npm run dev
npm run build
npm run start
```

Static verification:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
```

Demo / replay:

```bash
npm run demo:reset
npm run demo:seed
npm run demo:golden-path
npm run demo:replay
```

Other useful scripts:

```bash
npm run prisma:generate
npm run prisma:validate
npm run db:seed
npm run ci:failure-example
```

## Main routes and flows

- `/` — landing page and founder entry point
- `/onboarding` — founder setup and initial backlog generation
- `/dashboard` — founder dashboard, audit, payout state, emergency controls
- `/dashboard/workers` — worker directory, applicant funnel, in-product payout connect
- `/apply` — inbound public worker application page
- `/settings` — founder policy settings and payout-connect guidance
- `/worker/[workerId]` — worker inbox and mission accept / decline flow
- `/worker/[workerId]/submission` — submission workspace and verification intake
- `/api/health` — health endpoint

## Runtime modes

BigBoss currently has two important operating modes.

### 1. Normal runtime

The app runs as a Next.js web app with Prisma-backed services where available.

### 2. Deterministic local test / demo runtime

When `BIGBOSS_TEST_MODE=1`, the repo uses deterministic local file-backed state for flows such as onboarding, workers, assignments, submissions, payouts, and disputes. This mode is used heavily by Playwright tests and the golden-path replay scripts.

Important test/demo environment variables you will see in this repo:

- `BIGBOSS_TEST_MODE`
- `PLAYWRIGHT_E2E_PORT`
- `BIGBOSS_ONBOARDING_STATE_PATH`
- `BIGBOSS_WORKER_SOURCING_STATE_PATH`
- `BIGBOSS_PAYOUT_STATE_PATH`
- `BIGBOSS_DISPUTE_STATE_PATH`
- `BIGBOSS_DEMO_ID_SEED`
- `BIGBOSS_DEMO_FIXED_NOW`
- `BIGBOSS_DEMO_TODAY`

## Founder golden path

The intended demo loop is:

1. Complete founder onboarding
2. Generate a starter backlog
3. Seed or create workers
4. Assign work to a pre-vetted worker
5. Accept the task in the worker inbox
6. Open the submission workspace
7. Submit a valid markdown artifact
8. Pass deterministic verification
9. Create payout
10. Review payout/audit/freeze/pause state on the founder dashboard

The replay command automates this deterministic loop:

```bash
npm run demo:replay
```

Evidence output includes:

- `.sisyphus/tmp/golden-path-frames/01-founder-dashboard.png`
- `.sisyphus/tmp/golden-path-frames/02-worker-inbox.png`
- `.sisyphus/tmp/golden-path-frames/03-submission-workspace.png`
- `.sisyphus/tmp/golden-path-frames/04-verification-passed.png`
- `.sisyphus/tmp/golden-path-frames/05-founder-controls-audit.png`
- `.sisyphus/evidence/task-10-golden-path.mp4`

## Worker payout connect

BigBoss now hosts a narrow in-product payout-connect step from `/dashboard/workers`.

- founders can enter a worker Stripe account identifier
- worker payout readiness derives from that connected state
- payout creation stays blocked until that state exists

This is intentionally a narrow MVP flow and not a full production Stripe onboarding platform.

## Verification workflow

The current CI workflow runs:

```bash
npm ci
npm run lint
rm -rf .next && npm run typecheck
npm run test
npx playwright install --with-deps chromium
npm run test:e2e
```

Locally, the most reliable broad verification sweep in this repo is:

```bash
npm run lint && \
npm run test && \
rm -rf .next && \
npm run build && \
npm run typecheck && \
PLAYWRIGHT_E2E_PORT=3133 npm run test:e2e && \
PLAYWRIGHT_E2E_PORT=3134 npm run demo:replay
```

## Repository guide

- `app/` — Next.js app routes and API handlers
- `src/features/` — feature modules such as onboarding, workers, assignments, submissions, payouts, founder surfaces
- `src/domain/` — workflow/state-machine level domain logic
- `prisma/` — schema and seed wiring
- `tests/unit/` — feature and service unit tests
- `tests/integration/` — route and feature integration tests
- `tests/e2e/` — Playwright browser flows
- `tests/fixtures/` — deterministic fixtures for replay / e2e
- `scripts/demo/` — deterministic demo runtime and replay tooling
- `.sisyphus/evidence/` — generated evidence artifacts
- `.sisyphus/notepads/` — learnings, issues, decisions, and repo caveats captured during execution

## Known limitations

- `db:seed` is not a full normal-runtime bootstrap path yet. In `BIGBOSS_TEST_MODE=1`, it seeds deterministic demo state; outside that mode it currently logs that bootstrap wiring is ready.
- The repo still contains environmental noise around stale `.next` artifacts. If route/build behavior looks inconsistent, clear `.next` before retrying.
- Playwright is most stable here with explicit `PLAYWRIGHT_E2E_PORT` values and serial execution.
- The repo mixes Prisma-backed runtime paths with deterministic file-backed test/demo paths; tests and replay rely on the deterministic path intentionally.
- The generated file `.sisyphus/evidence/task-10-golden-path.mp4` may contain a valid replay artifact produced through the local Python assembly path available in this environment.
- This is still an MVP shaped around one founder-operated company and one narrow business loop.

## Troubleshooting

### App fails to start

Check env validation first:

```bash
cat .env.example
```

The app requires valid `DATABASE_URL` and `STRIPE_SECRET_KEY` values.

### E2E failures on startup or wrong page routing

Use a fresh port and clear `.next`:

```bash
rm -rf .next
PLAYWRIGHT_E2E_PORT=3201 npm run test:e2e
```

### Demo replay fails intermittently

Retry on a fresh port:

```bash
PLAYWRIGHT_E2E_PORT=3202 npm run demo:replay
```

### Health endpoint works but route behavior looks stale

This is often a stale `.next` problem in the current environment:

```bash
rm -rf .next
npm run build
```

## Why this repo exists

We kept seeing the same problem: many people install OpenClaw, send one message, and then do not know what to do next.

BigBoss is our attempt to widen the frame.

### Short founder thesis

> Too many people install OpenClaw, send one message, and still have no idea what to do next. BigBoss starts from a more radical premise: if AI can make calmer and more globally rational operating decisions than we can, then stop treating it like a sidekick — hire it as the CEO. The human founder keeps one non-negotiable power, the ability to pull the plug, while humans focus on solving physical-world problems in the real world. Under that model, an 8-hour founder workday becomes realistic: BigBoss runs the operating loop, and the human keeps ultimate control.

### The idea

Inspired in part by *The Three-Body Problem*, the premise is:

- first, admit that AI may be better than us at making cold, rational, globally optimized operational decisions
- then hire an **AI CEO** instead of treating AI like a passive assistant
- keep one human power firmly in hand: the ability to **pull the plug**
- let humans focus on solving the messy physical-world problems that still require judgment, execution, coordination, and presence

In practice, that means the human founder does not need to micromanage every next step.
The founder sets goals, budgets, payout caps, and emergency stops.
BigBoss handles the operational decomposition: what should happen next, who should do it, how it should be verified, and when money should move.

### The founder posture

The model we are aiming for is simple:

- the founder works a bounded schedule — for example, **8 hours a day**
- BigBoss keeps the company moving within explicit policy limits
- the human keeps strategic oversight and the hard stop power
- the physical world remains a human execution surface, while AI acts as the operating brain

### Why the product is designed this way

That is why this repo is built around:

- onboarding that ends in an actionable backlog instead of an empty chat
- explicit policies for budget, payout, artifact type, and pause/freeze controls
- a full founder-to-worker operating loop that can be replayed and verified

The goal is not “AI helps me draft things.”
The goal is: **AI runs the operational loop, humans execute in the real world, and the founder keeps ultimate control.**
