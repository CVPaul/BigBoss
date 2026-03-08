# BigBoss MVP: Proactive AI Boss for Solo Founders and 3–5 Person Startup Teams

## TL;DR
> **Summary**: Build a narrow, end-to-end MVP where a founder gives BigBoss one startup goal, and BigBoss proactively creates work, recruits or selects freelancers, assigns tasks, verifies submitted artifacts, and pays workers within strict policy caps.
> **Deliverables**:
> - Single-tenant web product for one founder-run company
> - Founder onboarding that generates the first actionable backlog instead of an empty chat
> - Worker hiring, assignment, submission, verification, payout, and audit loop
> - Deterministic TDD + browser/API verification for the full operating loop
> **Effort**: Large
> **Parallel**: YES - 2 waves
> **Critical Path**: 1 → 2 → 3 → 4 → 6 → 7 → 8 → 9 → 10

## Context
### Original Request
- Build an AI Boss system named BigBoss.
- Different from OpenClaw: BigBoss is not a human hiring AI; BigBoss is AI hiring humans.
- BigBoss proactively assigns tasks to humans instead of waiting for human tasking.
- Boss responsibilities include keeping the company operating on cost, efficiency, and profitability.

### Interview Summary
- v1 output is an MVP product plan, not a broad framework.
- Target company size is a solo founder or a small 3–5 person startup team.
- Worker model is freelancers.
- Autonomy target is full-process autonomy during normal runtime.
- Primary interface is a web platform.
- Business depth is a real business loop, not a simulation.
- Optimization order is `profit > quality > speed`.
- Hiring scope includes both a pre-vetted talent pool and open-market inbound recruiting.
- Test strategy is TDD.
- OpenClaw is a reference point, but BigBoss must solve the blank-slate problem: after setup, users should immediately receive actionable next work.

### Metis Review (gaps addressed)
- Locked the MVP to a **single-company, single-founder, single-domain** operating loop to prevent platform sprawl.
- Added explicit authority boundaries, budget caps, payout gates, audit requirements, and founder emergency controls.
- Fixed the missing “what is the first business domain?” gap by choosing one domain with verifiable outputs.
- Fixed the missing “what can be verified automatically?” gap by limiting v1 worker deliverables to `markdown text` and `URL` artifacts.
- Fixed the missing “what does open market mean?” gap by defining it as a **public BigBoss application page for inbound candidates**, not broad external scraping or outbound spam.

## Work Objectives
### Core Objective
Deliver a production-shaped MVP where BigBoss acts as an AI founder-operator for a **content-led indie startup**: the founder provides one business goal, BigBoss turns it into a prioritized backlog, hires from a pre-vetted pool or public applicant flow, assigns work to humans, verifies outputs, pays approved work automatically, and keeps a complete audit trail.

### Deliverables
- Founder onboarding flow that captures company, business goal, budget, payout policy, and emergency controls
- BigBoss planner that converts the goal into a 7-day startup execution backlog
- Worker sourcing flow for pre-vetted workers and public applicants
- Worker inbox for task acceptance, rejection, submission, and rework
- Verification engine for `markdown` and `URL` submissions only
- Automated payout flow using Stripe Connect Express in supported regions only
- Founder dashboard with audit log, pause switch, and payout freeze
- Full TDD suite plus end-to-end QA evidence

### Definition of Done (verifiable conditions with commands)
- `npm install && npm run lint && npm run typecheck && npm run test && npm run test:e2e` exits `0`.
- `npm run dev` starts the web app and `/api/health` returns `{ "status": "ok" }`.
- Creating a founder company and goal via API generates at least 3 actionable BigBoss tasks within one planning cycle.
- A pre-vetted worker can accept a task, submit a markdown artifact, receive deterministic verification, and trigger a payout when the result passes policy.
- A public applicant can apply, be auto-screened, get one assigned task, and remain blocked from a second task until the first is verified.
- Founder pause mode prevents new assignments and payouts without deleting existing data.
- Audit API returns a complete event chain for `company_created`, `goal_created`, `task_created`, `worker_selected`, `task_assigned`, `submission_received`, `verification_completed`, and `payout_created|payout_blocked`.

### Must Have
- Single-tenant MVP for one founder-operated company
- Domain fixed to content-led startup operations
- BigBoss proactive backlog generation on onboarding and on scheduled planning ticks
- Worker task objects with `why_now`, `deadline`, `accept/reject`, `status`, `blocked_by`, and `follow_up_at`
- Founder-funded wallet and enforceable budget caps
- Auto payout only after verification pass and policy checks
- Full auditability and emergency stop controls
- TDD for every major state transition and failure path

### Must NOT Have (guardrails, AI slop patterns, scope boundaries)
- No generalized framework, plugin platform, or agent marketplace
- No multi-tenant SaaS, enterprise org charts, or complex role hierarchy
- No outbound scraping/spam recruiting on third-party marketplaces in v1
- No support for non-verifiable artifact types like arbitrary design binaries, videos, or unconstrained code repositories
- No human approval step in the normal happy path; founder control exists only as policy setup plus emergency override
- No payouts without a verification result and budget authorization
- No “empty chat after setup” onboarding experience

## Verification Strategy
> ZERO HUMAN INTERVENTION — all verification is agent-executed.
- Test decision: **TDD** with Vitest for domain/API logic and Playwright for browser flows
- QA policy: Every task below includes agent-executed happy-path and failure-path scenarios
- Evidence: `.sisyphus/evidence/task-{N}-{slug}.{ext}`
- Runtime verification policy:
  - In-scope artifacts: `markdown`, `plain text`, `URL`
  - Out-of-scope artifacts: binaries, images, audio, video, arbitrary zip uploads
  - Verification must always return `passed`, `failed`, or `needs_rework`; never null

## Execution Strategy
### Parallel Execution Waves
> Target: 5 tasks in Wave 1, 5 tasks in Wave 2.

Wave 1: foundation and policy spine
- Task 1: App/runtime bootstrap
- Task 2: Domain schema + state machines + audit primitives
- Task 3: Founder onboarding + policy matrix
- Task 4: Proactive planning engine
- Task 5: Worker sourcing foundation

Wave 2: execution loop and operator surfaces
- Task 6: Worker task inbox and assignment loop
- Task 7: Submission + verification engine
- Task 8: Payout orchestration and dispute gates
- Task 9: Founder dashboard, audit, and emergency controls
- Task 10: End-to-end demo seed, CI hardening, and launch verification

### Dependency Matrix (full, all tasks)
| Task | Depends On | Blocks |
|---|---|---|
| 1 | none | 2,3,4,5,10 |
| 2 | 1 | 3,4,5,6,7,8,9,10 |
| 3 | 1,2 | 4,8,9,10 |
| 4 | 1,2,3 | 6,9,10 |
| 5 | 1,2 | 6,8,10 |
| 6 | 2,4,5 | 7,8,9,10 |
| 7 | 2,6 | 8,9,10 |
| 8 | 2,3,5,7 | 9,10 |
| 9 | 2,3,4,6,7,8 | 10 |
| 10 | 1,2,3,4,5,6,7,8,9 | Final verification |

### Agent Dispatch Summary (wave → task count → categories)
- Wave 1 → 5 tasks → `unspecified-high`, `deep`, `visual-engineering`
- Wave 2 → 5 tasks → `unspecified-high`, `deep`, `visual-engineering`
- Final Verification → 4 tasks → `oracle`, `unspecified-high`, `unspecified-high + playwright`, `deep`

## TODOs
> Implementation + Test = ONE task. Never separate.
> Every task below is scoped to a single app, not a framework.

- [x] 1. Bootstrap the single-app web runtime and TDD toolchain

  **What to do**: Create one TypeScript web application using Next.js App Router, Prisma, PostgreSQL, Vitest, Playwright, and Stripe SDK. Set up local development, linting, typechecking, env validation, seed wiring, and a `/api/health` endpoint. Add the first red-green tests for app boot and health status.
  **Must NOT do**: Do not introduce a monorepo, plugin architecture, microservices, background queue cluster, or mobile client.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: full-stack bootstrap with multiple moving parts
  - Skills: [`playwright`] — needed for browser/e2e smoke setup
  - Omitted: [`frontend-ui-ux`] — bootstrap is infrastructure-first, not design-heavy

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: [2,3,4,5,10] | Blocked By: []

  **References**:
  - Source: `/volume/pt-data/xqli/BigBoss/innovation.md:1` — product thesis that the app must support
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — confirmed MVP boundaries
  - External: `https://nextjs.org/docs/app/getting-started/project-structure` — App Router structure
  - External: `https://www.prisma.io/docs/orm/overview/introduction` — Prisma/Postgres setup
  - External: `https://playwright.dev/docs/intro` — E2E test setup

  **Acceptance Criteria**:
  - [ ] `npm install` succeeds without manual patching
  - [ ] `npm run lint` exits `0`
  - [ ] `npm run typecheck` exits `0`
  - [ ] `npm run test` exits `0`
  - [ ] `npm run test:e2e` runs a Playwright smoke test against the app shell and exits `0`
  - [ ] `curl -s http://localhost:3000/api/health | jq -r '.status'` returns `ok`

  **QA Scenarios**:
  ```
  Scenario: App starts and exposes health endpoint
    Tool: Bash
    Steps: run `npm run dev`; call `curl -s http://localhost:3000/api/health`
    Expected: JSON response contains `{"status":"ok"}`
    Evidence: .sisyphus/evidence/task-1-bootstrap-health.txt

  Scenario: Invalid environment blocks startup cleanly
    Tool: Bash
    Steps: start app with one required env var removed
    Expected: startup fails with explicit missing-env error, not a silent crash
    Evidence: .sisyphus/evidence/task-1-bootstrap-env-error.txt
  ```

  **Commit**: YES | Message: `feat(app): bootstrap bigboss runtime and test harness` | Files: [app/**, prisma/**, tests/**, package.json, playwright.config.*, vitest.config.*]

- [x] 2. Define the BigBoss data model, state machines, and audit spine

  **What to do**: Implement the authoritative schema for companies, founder policies, workers, applications, tasks, assignments, submissions, verifications, payouts, disputes, and audit events. Define explicit state machines for task lifecycle and worker lifecycle. Add tests for every allowed and forbidden state transition.
  **Must NOT do**: Do not leave status values implicit in UI code or rely on free-form strings without centralized enums and transition guards.

  **Recommended Agent Profile**:
  - Category: `deep` — Reason: schema and state-model decisions control the rest of the product
  - Skills: []
  - Omitted: [`playwright`] — domain logic first; browser not needed yet

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: [3,4,5,6,7,8,9,10] | Blocked By: [1]

  **References**:
  - Source: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — confirmed scope and constraints
  - Metis requirement: task lifecycle must cover creation, assignment, submission, verification, payout, pause, dispute
  - External: `https://martinfowler.com/bliki/StateMachine.html` — state transition modeling guidance
  - External: `https://www.prisma.io/docs/orm/prisma-schema/data-model/models` — Prisma model definitions

  **Acceptance Criteria**:
  - [ ] Schema migration creates all core tables with relations and constraints
  - [ ] Unit tests cover valid and invalid transitions for `task`, `worker`, `submission`, and `payout`
  - [ ] Audit event helper records immutable events with actor, subject, action, payload, and timestamp
  - [ ] API/domain code cannot transition task state without using transition guards

  **QA Scenarios**:
  ```
  Scenario: Valid task transition sequence persists correctly
    Tool: Bash
    Steps: run targeted tests for `created -> assigned -> submitted -> verified_passed -> paid`
    Expected: all transitions pass and audit events are emitted in order
    Evidence: .sisyphus/evidence/task-2-state-happy.txt

  Scenario: Invalid transition is rejected
    Tool: Bash
    Steps: run targeted test attempting `created -> paid`
    Expected: transition throws explicit domain error and no payout audit event is recorded
    Evidence: .sisyphus/evidence/task-2-state-error.txt
  ```

  **Commit**: YES | Message: `feat(domain): add bigboss workflow state machines` | Files: [prisma/schema.prisma, src/domain/**, src/lib/audit/**, tests/domain/**]

- [x] 3. Build founder onboarding and policy controls that generate the first backlog

  **What to do**: Implement the founder onboarding flow for company name, startup goal, daily budget, max payout per task, allowed artifact types, founder pause controls, and Stripe connection setup. At completion, BigBoss must immediately create a starter backlog instead of leaving the founder in an empty dashboard.
  **Must NOT do**: Do not provide a blank chat-first onboarding, optionalize core policy fields, or defer budget/pause controls until later.

  **Recommended Agent Profile**:
  - Category: `visual-engineering` — Reason: onboarding UX must be crisp and reduce blank-slate confusion
  - Skills: [`frontend-ui-ux`, `playwright`] — needed for guided setup and browser verification
  - Omitted: []

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: [4,8,9,10] | Blocked By: [1,2]

  **References**:
  - Inspiration to copy: `https://github.com/openclaw/openclaw/blob/a5c07fa1157d744a0c56d0a734d153f5e45fcd46/docs/start/wizard.md#L7-L14` — guided onboarding
  - Inspiration to invert: `https://github.com/openclaw/openclaw/blob/a5c07fa1157d744a0c56d0a734d153f5e45fcd46/docs/start/getting-started.md#L9-L16` — avoid ending at empty chat
  - Source: `/volume/pt-data/xqli/BigBoss/innovation.md:1` — BigBoss must proactively direct work
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — target audience and budget/profit posture

  **Acceptance Criteria**:
  - [ ] Browser onboarding collects all required policy fields without hidden defaults
  - [ ] Completing onboarding creates one company, one founder policy record, and at least 3 tasks generated from the startup goal
  - [ ] Founder can toggle pause mode on/off from settings and the state is persisted
  - [ ] Attempting to finish onboarding without a budget cap or payout cap is blocked with explicit validation

  **QA Scenarios**:
  ```
  Scenario: Founder completes onboarding and gets first backlog
    Tool: Playwright
    Steps: open onboarding; enter company `Acme Indie`; goal `Publish 3 SEO articles this week`; daily budget `200`; max payout `60`; complete flow
    Expected: dashboard shows at least 3 generated tasks with `why now` text, not an empty state
    Evidence: .sisyphus/evidence/task-3-onboarding-happy.png

  Scenario: Founder omits budget cap
    Tool: Playwright
    Steps: complete onboarding form with budget field empty
    Expected: submit blocked with visible validation message about required budget cap
    Evidence: .sisyphus/evidence/task-3-onboarding-error.png
  ```

  **Commit**: YES | Message: `feat(onboarding): create founder setup and policy flow` | Files: [app/(onboarding)/**, src/features/onboarding/**, tests/e2e/onboarding.spec.ts, tests/unit/onboarding/**]

- [x] 4. Implement the proactive planning engine for one content-led startup loop

  **What to do**: Build the BigBoss planning engine that converts the founder goal into a 7-day task backlog for a content-led startup. Each generated task must include `title`, `why_now`, `expected_artifact_type`, `budget_cap`, `deadline`, `priority`, and `acceptance_checklist`. Add a scheduled planning tick that refreshes backlog only when the founder is not paused.
  **Must NOT do**: Do not generate open-ended tasks without acceptance criteria, create tasks outside the selected business goal, or mutate existing accepted assignments during replanning.

  **Recommended Agent Profile**:
  - Category: `deep` — Reason: core product intelligence and guardrails
  - Skills: []
  - Omitted: [`frontend-ui-ux`] — task generation logic is primary

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: [6,9,10] | Blocked By: [1,2,3]

  **References**:
  - Inspiration to invert: `https://github.com/openclaw/openclaw/blob/a5c07fa1157d744a0c56d0a734d153f5e45fcd46/docs/gateway/heartbeat.md#L8-L24` — move from heartbeat nudges to durable task creation
  - Inspiration to avoid: `https://github.com/openclaw/openclaw/blob/a5c07fa1157d744a0c56d0a734d153f5e45fcd46/src/auto-reply/heartbeat.ts#L1-L8` — do not rely on vague periodic prompts
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — narrow MVP positioning

  **Acceptance Criteria**:
  - [ ] Creating or updating a founder goal produces only content-domain tasks
  - [ ] Every generated task contains non-empty `why_now`, `deadline`, `budget_cap`, and `acceptance_checklist`
  - [ ] Planning tick respects founder pause mode and creates no new tasks when paused
  - [ ] Replanning never duplicates an already open equivalent task

  **QA Scenarios**:
  ```
  Scenario: BigBoss generates a usable 7-day backlog
    Tool: Bash
    Steps: POST founder goal to planning endpoint; query generated tasks
    Expected: response includes at least 3 content tasks with explicit acceptance checklist and deadlines
    Evidence: .sisyphus/evidence/task-4-planner-happy.json

  Scenario: Planning tick runs while founder is paused
    Tool: Bash
    Steps: set company pause flag true; trigger planning tick; query recent tasks
    Expected: no new tasks created and audit includes `planning_skipped_paused`
    Evidence: .sisyphus/evidence/task-4-planner-error.json
  ```

  **Commit**: YES | Message: `feat(planning): add proactive startup backlog generation` | Files: [src/features/planning/**, app/api/planning/**, tests/unit/planning/**, tests/integration/planning/**]

- [x] 5. Implement worker sourcing for pre-vetted talent and inbound public applicants

  **What to do**: Add two sourcing lanes: (1) a pre-vetted internal worker directory and (2) a public BigBoss application page where candidates can apply inbound. Build screening rules for skill tags, rate range, artifact fit, and availability. Restrict open-market behavior to inbound applications only.
  **Must NOT do**: Do not add outbound scraping, marketplace automation bots, email blasting, or third-party marketplace integrations in v1.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: combines data model, API, and lightweight UI flows
  - Skills: [`playwright`] — needed for applicant page verification
  - Omitted: [`frontend-ui-ux`] — minimal public page sufficient

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: [6,8,10] | Blocked By: [1,2]

  **References**:
  - Metis guardrail: define open market as inbound only
  - OpenClaw trust cue: `https://github.com/openclaw/openclaw/blob/a5c07fa1157d744a0c56d0a734d153f5e45fcd46/docs/channels/pairing.md#L19-L27` — explicit trust boundaries
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — hiring scope includes pre-vetted + open market

  **Acceptance Criteria**:
  - [ ] Founder can create and edit pre-vetted worker profiles
  - [ ] Public applicant can submit profile, rates, skill tags, and sample links through a dedicated page
  - [ ] Screening assigns one of `approved_pool`, `pending_review`, or `rejected` deterministically
  - [ ] Applicants from the public page cannot receive tasks until screening status is `approved_pool`

  **QA Scenarios**:
  ```
  Scenario: Public applicant becomes approved pool candidate
    Tool: Playwright
    Steps: visit public apply page; submit valid content-writer profile with sample URL and rate inside limits
    Expected: application saved with status `approved_pool`
    Evidence: .sisyphus/evidence/task-5-sourcing-happy.png

  Scenario: Applicant missing required sample URL
    Tool: Playwright
    Steps: submit application without sample URL
    Expected: application blocked with explicit validation error
    Evidence: .sisyphus/evidence/task-5-sourcing-error.png
  ```

  **Commit**: YES | Message: `feat(workers): add sourcing and applicant intake` | Files: [app/apply/**, app/dashboard/workers/**, src/features/workers/**, tests/e2e/apply.spec.ts, tests/unit/workers/**]

- [x] 6. Build the worker assignment loop and worker inbox

  **What to do**: Implement BigBoss worker selection and task assignment for approved workers only. Build the worker inbox UI where a worker can view `why_now`, budget, deadline, acceptance checklist, and accept or decline the task. Ensure one public applicant cannot hold multiple active tasks simultaneously in v1.
  **Must NOT do**: Do not auto-assign tasks to unapproved workers, hide task rationale, or permit overlapping active tasks for the same worker without explicit founder policy support.

  **Recommended Agent Profile**:
  - Category: `visual-engineering` — Reason: assignment visibility and worker task clarity are core UX
  - Skills: [`frontend-ui-ux`, `playwright`] — needed for inbox clarity and end-to-end verification
  - Omitted: []

  **Parallelization**: Can Parallel: YES | Wave 2 | Blocks: [7,8,9,10] | Blocked By: [2,4,5]

  **References**:
  - OpenClaw contrast: `https://github.com/openclaw/openclaw/blob/a5c07fa1157d744a0c56d0a734d153f5e45fcd46/docs/tools/subagents.md#L7-L13` — distinguish human assignments from agent sub-jobs
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — BigBoss must proactively assign human work
  - Metis guardrail: no duplicate/conflicting assignments; single active task for new public applicants

  **Acceptance Criteria**:
  - [ ] Only workers with status `approved_pool` can be selected for assignment
  - [ ] Assigned task payload includes `why_now`, `deadline`, `budget_cap`, and `acceptance_checklist`
  - [ ] Worker can explicitly accept or decline a task; both outcomes create audit events
  - [ ] Declined task returns to sourcing/selection state without creating payout eligibility
  - [ ] Worker with one active public-lane task cannot receive a second active task

  **QA Scenarios**:
  ```
  Scenario: Approved worker accepts assigned task
    Tool: Playwright
    Steps: sign in as approved worker; open inbox; review task details; click Accept
    Expected: task state changes to `in_progress` and audit includes `task_accepted`
    Evidence: .sisyphus/evidence/task-6-inbox-happy.png

  Scenario: Unapproved worker attempts to access assignment
    Tool: Playwright
    Steps: sign in as applicant with status `pending_review`; open inbox route
    Expected: no task is assignable and UI explains approval is required first
    Evidence: .sisyphus/evidence/task-6-inbox-error.png
  ```

  **Commit**: YES | Message: `feat(assignments): add worker inbox and assignment flow` | Files: [app/worker/**, src/features/assignments/**, tests/e2e/worker-inbox.spec.ts, tests/unit/assignments/**]

- [x] 7. Implement submission intake and deterministic verification rules

  **What to do**: Build submission endpoints and UI for `markdown` and `URL` artifacts only. Implement deterministic verification rules for structure, required sections, keyword presence, URL reachability, and content-length thresholds. Support `passed`, `needs_rework`, and `failed` outcomes with machine-readable reasons.
  **Must NOT do**: Do not accept unconstrained file uploads, produce null verification results, or silently pass submissions without explicit checks.

  **Recommended Agent Profile**:
  - Category: `deep` — Reason: verification logic is the hardest trust boundary in the MVP
  - Skills: []
  - Omitted: [`frontend-ui-ux`] — logic dominates UI here

  **Parallelization**: Can Parallel: YES | Wave 2 | Blocks: [8,9,10] | Blocked By: [2,6]

  **References**:
  - Metis guardrail: v1 artifact types must be verifiable and deterministic
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — narrow MVP, real business loop
  - External: `https://playwright.dev/docs/api/class-apiresponse` — URL reachability tests for e2e support

  **Acceptance Criteria**:
  - [ ] Worker can submit either markdown text or URL artifact for an assigned task
  - [ ] Verification result is always one of `passed`, `needs_rework`, or `failed`
  - [ ] Failed or rework results persist explicit reasons tied to acceptance checklist items
  - [ ] Verification pass creates payout eligibility; fail/rework does not
  - [ ] Rework loop increments attempt count and enforces max retry policy

  **QA Scenarios**:
  ```
  Scenario: Markdown submission passes deterministic verification
    Tool: Bash
    Steps: POST submission containing all required headings, minimum length, and required keyword
    Expected: verification status returns `passed` with no blocking reasons
    Evidence: .sisyphus/evidence/task-7-verify-happy.json

  Scenario: URL submission is unreachable
    Tool: Bash
    Steps: POST submission with invalid URL artifact
    Expected: verification status returns `failed` with reason `url_unreachable`
    Evidence: .sisyphus/evidence/task-7-verify-error.json
  ```

  **Commit**: YES | Message: `feat(verification): add deterministic submission checks` | Files: [src/features/submissions/**, src/features/verification/**, app/api/submissions/**, tests/unit/verification/**, tests/integration/submissions/**]

- [x] 8. Add payout orchestration, freeze gates, and dispute handling

  **What to do**: Integrate Stripe Connect Express for worker payouts. Build payout creation only after verification pass, founder policy compliance, and available budget. Add payout freeze behavior during founder pause mode or dispute state. Implement a minimal dispute flow where failed workers can request review, which blocks payout and new assignments for that task until resolved.
  **Must NOT do**: Do not auto-payout on submission receipt, bypass budget caps, or allow disputes to coexist with completed payout settlement on the same task.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: payment system plus policy gates and state coupling
  - Skills: []
  - Omitted: [`frontend-ui-ux`] — payment correctness matters more than polish

  **Parallelization**: Can Parallel: YES | Wave 2 | Blocks: [9,10] | Blocked By: [2,3,5,7]

  **References**:
  - Metis guardrail: approval matrix and dollar thresholds must be explicit
  - External: `https://stripe.com/docs/connect/express-accounts` — worker payout account flow
  - External: `https://stripe.com/docs/connect/separate-charges-and-transfers` — payout transfer model
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — real business loop with autonomous payment intent

  **Acceptance Criteria**:
  - [ ] Payout cannot be created unless verification status is `passed`
  - [ ] Payout cannot exceed task budget cap or remaining company daily budget
  - [ ] Founder pause mode blocks payout creation with explicit `payout_blocked_paused` audit event
  - [ ] Opening a dispute moves task into frozen state and blocks payout until resolution
  - [ ] Stripe account connection is required before worker can be marked payout-ready

  **QA Scenarios**:
  ```
  Scenario: Passed task creates payout successfully
    Tool: Bash
    Steps: create verified-passed submission for payout-ready worker; trigger payout endpoint
    Expected: payout status becomes `created` and audit includes `payout_created`
    Evidence: .sisyphus/evidence/task-8-payout-happy.json

  Scenario: Founder pause blocks payout
    Tool: Bash
    Steps: set founder pause mode true; trigger payout endpoint for passed task
    Expected: payout status remains blocked and audit includes `payout_blocked_paused`
    Evidence: .sisyphus/evidence/task-8-payout-error.json
  ```

  **Commit**: YES | Message: `feat(payouts): enforce budgeted payout automation` | Files: [src/features/payouts/**, src/features/disputes/**, app/api/payouts/**, tests/unit/payouts/**, tests/integration/payouts/**]

- [x] 9. Build the founder dashboard, audit center, and emergency controls

  **What to do**: Implement the founder dashboard showing goal status, generated backlog, worker funnel, verification outcomes, payout status, budget burn, and complete audit log. Add emergency controls for `pause assignments`, `freeze payouts`, and `archive goal`. Ensure these controls take effect immediately and visibly.
  **Must NOT do**: Do not bury emergency controls, require database edits for overrides, or expose worker-private data beyond what founder operationally needs.

  **Recommended Agent Profile**:
  - Category: `visual-engineering` — Reason: operator trust depends on clarity and visibility
  - Skills: [`frontend-ui-ux`, `playwright`] — needed for dashboard usability and emergency control validation
  - Omitted: []

  **Parallelization**: Can Parallel: YES | Wave 2 | Blocks: [10] | Blocked By: [2,3,4,6,7,8]

  **References**:
  - OpenClaw trust and continuity contrast: `https://github.com/openclaw/openclaw/blob/a5c07fa1157d744a0c56d0a734d153f5e45fcd46/docs/concepts/session.md#L46-L52` — BigBoss needs explicit multi-person operational visibility, not hidden shared context
  - Metis guardrail: founder must be able to stop AI, freeze payouts, and inspect every irreversible action
  - Draft: `/volume/pt-data/xqli/BigBoss/.sisyphus/drafts/bigboss-ai-boss-system.md:1` — auditable but non-blocking oversight

  **Acceptance Criteria**:
  - [ ] Dashboard shows counts for tasks by state, worker statuses, pending payouts, and budget remaining
  - [ ] Founder can pause assignments and freeze payouts from UI in under 2 clicks each
  - [ ] Audit center filters by entity type and event type and returns immutable event rows
  - [ ] Archiving a goal prevents future planning ticks from generating new tasks for that goal

  **QA Scenarios**:
  ```
  Scenario: Founder freezes payouts from dashboard
    Tool: Playwright
    Steps: open founder dashboard; click Freeze Payouts; refresh dashboard
    Expected: freeze state persists and payout cards show blocked status
    Evidence: .sisyphus/evidence/task-9-dashboard-happy.png

  Scenario: Archived goal still receives planning tick attempt
    Tool: Bash
    Steps: archive goal; trigger planning tick; query tasks for goal
    Expected: no new tasks are created and audit includes `planning_skipped_goal_archived`
    Evidence: .sisyphus/evidence/task-9-dashboard-error.json
  ```

  **Commit**: YES | Message: `feat(founder): add operating dashboard and emergency controls` | Files: [app/dashboard/**, src/features/founder/**, tests/e2e/founder-dashboard.spec.ts, tests/integration/audit/**]

- [x] 10. Ship the golden-path demo, CI pipeline, and launch verification suite

  **What to do**: Add seed data and scripted demo flow for one founder, one pre-vetted worker, one public applicant, one goal, and one full assignment-to-payout journey. Add CI for lint, typecheck, unit/integration tests, and Playwright. Produce launch-ready evidence for the complete BigBoss operating loop.
  **Must NOT do**: Do not add optional deployment targets, multi-environment matrix sprawl, or non-deterministic demo data.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: release hardening across app, tests, and CI
  - Skills: [`playwright`] — required for full golden-path evidence capture
  - Omitted: [`frontend-ui-ux`] — polish secondary to deterministic release flow

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: [Final verification] | Blocked By: [1,2,3,4,5,6,7,8,9]

  **References**:
  - Source: `/volume/pt-data/xqli/BigBoss/.sisyphus/plans/bigboss-ai-boss-system.md:1` — final MVP scope must remain narrow
  - External: `https://docs.github.com/en/actions/using-workflows` — CI workflow setup
  - External: `https://playwright.dev/docs/ci` — Playwright CI guidance

  **Acceptance Criteria**:
  - [ ] CI runs lint, typecheck, unit/integration tests, and e2e on every push/PR
  - [ ] Seed script creates deterministic demo entities for founder, workers, task, submission, and payout path
  - [ ] One command can reset local demo state and replay the golden path
  - [ ] Evidence files exist for onboarding, assignment, verification, payout, pause control, and audit log retrieval

  **QA Scenarios**:
  ```
  Scenario: Golden path completes from founder setup to payout
    Tool: Playwright
    Steps: run seed/reset; complete founder flow; inspect generated task; accept as worker; submit valid artifact; trigger payout
    Expected: final dashboard shows task paid and audit trail complete end-to-end
    Evidence: .sisyphus/evidence/task-10-golden-path.mp4

  Scenario: CI catches a broken verification rule
    Tool: Bash
    Steps: intentionally run test suite with a failing verification fixture
    Expected: CI/test command exits non-zero and points to failing verification test
    Evidence: .sisyphus/evidence/task-10-ci-error.txt
  ```

  **Commit**: YES | Message: `chore(release): add golden path verification and ci` | Files: [.github/workflows/**, prisma/seed.*, tests/e2e/**, tests/fixtures/**, scripts/**]

## Final Verification Wave (4 parallel agents, ALL must APPROVE)
- [x] F1. Plan Compliance Audit — oracle
- [x] F2. Code Quality Review — unspecified-high
- [x] F3. Real Manual QA — unspecified-high (+ playwright if UI)
- [x] F4. Scope Fidelity Check — deep

## Commit Strategy
- Commit after each numbered task; do not batch the entire MVP into one commit.
- Use conventional commit messages exactly as specified per task.
- Do not create a commit if the task acceptance criteria or QA evidence is incomplete.

## Success Criteria
- A new founder can complete setup and see an actionable company backlog in under 5 minutes.
- BigBoss can autonomously move one content task from idea → worker hired/selected → assignment → verified submission → payout.
- The product never issues a payout or new assignment while founder pause mode is active.
- The system preserves a complete audit trail for every irreversible action.
- The MVP remains intentionally narrow: one company, one founder admin, one content-led business domain, one web app.
