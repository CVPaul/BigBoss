# BigBoss bilingual README documentation

## TL;DR
> **Summary**: Add two canonical top-level developer READMEs for BigBoss: `README.md` in English and `README.zh-CN.md` in Chinese. Both files must stay semantically aligned, be grounded strictly in current repo truth, and make the MVP easy to understand, run, verify, and demo.
> **Deliverables**:
> - `README.md`
> - `README.zh-CN.md`
> - mirrored top-level documentation structure across both files
> - command/env/runtime-caveat coverage verified against current repo files
> **Effort**: Short
> **Parallel**: YES - 2 waves
> **Critical Path**: Task 1 → Task 2 → Task 3 → Task 4 → Task 5

## Context
### Original Request
- Add Chinese and English README files to make the repo easier to use.

### Interview Summary
- The repo currently has no README.
- The documentation must use two files rather than one bilingual file.
- Scope is full developer documentation, not lightweight usage-only notes.
- The docs must remain faithful to the current BigBoss MVP framing: AI hires humans, proactively assigns work, and targets solo founders / 3–5 person startup teams.

### Metis Review (gaps addressed)
- Mirror section order and command/env/route coverage across both languages to avoid bilingual drift.
- Document only current repo-proven behavior; do not imply future or idealized runtime flows.
- Add explicit runtime modes, prerequisites, caveats, and known limitations.
- Treat `package.json`, `.github/workflows/ci.yml`, `.env.example`, `src/env.ts`, `next.config.mjs`, demo scripts, and notepads as source of truth.

## Work Objectives
### Core Objective
Create two top-level README files that let a developer or founder understand what BigBoss is, what constraints define the MVP, how to set it up locally, how to run it, how to verify it, how demo mode works, and what caveats/limitations currently exist.

### Deliverables
- `README.md` — English canonical developer README
- `README.zh-CN.md` — Chinese canonical developer README
- Reciprocal language links near the top of both files
- Mirrored sections across both files covering setup, commands, runtime modes, routes/flows, verification, and limitations

### Definition of Done (verifiable conditions with commands)
- `test -f README.md && test -f README.zh-CN.md`
- `grep -n "README.zh-CN.md" README.md && grep -n "README.md" README.zh-CN.md`
- `grep -n "npm run dev\|npm run lint\|npm run typecheck\|npm run test\|npm run test:e2e\|npm run demo:reset\|npm run demo:seed\|npm run demo:golden-path\|npm run demo:replay" README.md README.zh-CN.md`
- `grep -n "DATABASE_URL\|STRIPE_SECRET_KEY" README.md README.zh-CN.md`
- `grep -n "BIGBOSS_TEST_MODE\|PLAYWRIGHT_E2E_PORT\|BIGBOSS_DEMO_\|BIGBOSS_.*STATE_PATH" README.md README.zh-CN.md`
- `grep -n "/onboarding\|/dashboard\|/dashboard/workers\|/apply\|/settings\|/worker/\|/api/health" README.md README.zh-CN.md`
- `grep -n "Node 20\|Python 3\|Postgres\|.next\|port\|file-backed\|Prisma\|deterministic demo\|Known limitations\|已知限制" README.md README.zh-CN.md`
- `grep -n "db:seed" README.md README.zh-CN.md`

### Must Have
- Two files only: `README.md` and `README.zh-CN.md`
- Matching section order and equivalent semantic content in both languages
- Product framing sourced from `innovation.md:1` and `src/components/home-page.tsx:17-24`
- Commands sourced from `package.json:6-24`
- Required env vars sourced from `.env.example:1-2`, `src/env.ts:3-28`, and `next.config.mjs:1-7`
- Verification flow sourced from `.github/workflows/ci.yml:27-45`
- Demo/replay guidance sourced from `scripts/demo/runtime.ts`, `scripts/demo/golden-path.ts`, and `prisma/seed.ts`
- Core routes/flows sourced from landing and app route files
- Explicit runtime-mode explanation: normal runtime vs deterministic test/demo mode
- Explicit caveats from notepads: `.next` cleanup, Playwright port handling, file-backed test mode, limited `db:seed`, artifact/evidence caveats

### Must NOT Have (guardrails, AI slop patterns, scope boundaries)
- Must NOT invent future features, idealized architecture, or unverified production claims
- Must NOT imply full production Stripe or fully unified runtime architecture beyond current repo truth
- Must NOT describe `db:seed` as full normal-runtime bootstrap if current code does not support that
- Must NOT create extra docs files, changelogs, wiki pages, or architecture spec files
- Must NOT let the two languages drift in command coverage, env coverage, or caveat coverage
- Must NOT hide the file-backed vs Prisma runtime split where relevant

## Verification Strategy
> ZERO HUMAN INTERVENTION — all verification is agent-executed.
- Test decision: tests-after + shell assertions/grep checks against generated docs
- QA policy: Every task includes agent-executed content verification
- Evidence: `.sisyphus/evidence/task-{N}-{slug}.{ext}`

## Execution Strategy
### Parallel Execution Waves
> Target: 5-8 tasks per wave. <3 per wave (except final) = under-splitting.
> Extract shared dependencies as Wave-1 tasks for max parallelism.

Wave 1: repo-truth extraction, README architecture, English draft baseline, Chinese mirrored structure, verification checklist

Wave 2: finalize bilingual content, parity pass, command/env caveat validation, final README QA, final verification wave

### Dependency Matrix (full, all tasks)
- Task 1 blocks Tasks 2-4
- Task 2 blocks Tasks 3-5
- Task 3 blocks Task 6
- Task 4 blocks Task 6
- Task 5 blocks Task 6
- Task 6 blocks Task 7
- Task 7 blocks Final Verification Wave

### Agent Dispatch Summary (wave → task count → categories)
- Wave 1 → 5 tasks → writing, quick
- Wave 2 → 2 tasks → writing, unspecified-high
- Final Wave → 4 tasks → oracle, unspecified-high, deep

## TODOs
> Implementation + Test = ONE task. Never separate.
> EVERY task MUST have: Agent Profile + Parallelization + QA Scenarios.

- [ ] 1. Extract canonical README source material from current repo truth

  **What to do**: Read and consolidate the exact source-of-truth material that the README files must reflect: product framing, commands, env requirements, CI verification order, demo scripts, route entry points, and caveats. Build a concise content map the executor will use while drafting both READMEs.
  **Must NOT do**: Do not draft prose from memory. Do not skip notepads. Do not treat outdated assumptions as source of truth.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: documentation source extraction and synthesis
  - Skills: [`offline-guard`] — why needed: avoid external docs and stay grounded in local repo truth
  - Omitted: [`playwright`] — why not needed: no browser interaction required for this task

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: [2, 3, 4, 5] | Blocked By: []

  **References** (executor has NO interview context — be exhaustive):
  - Product framing: `innovation.md:1` — Chinese concept origin for BigBoss
  - Product framing: `src/components/home-page.tsx:17-24` — English headline and positioning
  - Founder flow links: `src/components/home-page.tsx:25-43` — canonical route entry points surfaced publicly
  - Commands: `package.json:6-24` — canonical npm scripts
  - Required env template: `.env.example:1-2` — minimum local env values
  - Runtime env validation: `src/env.ts:3-28` — enforced env schema
  - Startup guard: `next.config.mjs:1-7` — app boot fails if env is missing
  - CI verification order: `.github/workflows/ci.yml:27-45` — authoritative lint/typecheck/test/e2e order
  - E2E runtime mode: `playwright.config.ts:3-19` — serial workers, dynamic port, `.next` cleanup, test mode
  - Test reset route: `app/api/test/reset/route.ts:12-42` — only available under `BIGBOSS_TEST_MODE=1`
  - Demo seed/runtime: `scripts/demo/runtime.ts:89-285` — deterministic demo state and timeline
  - Demo replay: `scripts/demo/golden-path.ts:49-106` — replay flow and evidence output
  - Limitations/caveats: `.sisyphus/notepads/bigboss-ai-boss-system/learnings.md`, `.sisyphus/notepads/bigboss-ai-boss-system/issues.md`, `.sisyphus/notepads/bigboss-ai-boss-system/problems.md`, `.sisyphus/notepads/bigboss-ai-boss-system/decisions.md`

  **Acceptance Criteria** (agent-executable only):
  - [ ] A working source map exists in the executor notes covering product framing, commands, env, runtime modes, routes, demo commands, and caveats with exact file references
  - [ ] No README claim in later tasks depends on external or unverified information

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Source-of-truth inventory is complete
    Tool: Bash
    Steps: run `test -f innovation.md && test -f package.json && test -f .env.example && test -f src/env.ts && test -f next.config.mjs && test -f .github/workflows/ci.yml && test -f playwright.config.ts && test -f scripts/demo/runtime.ts && test -f scripts/demo/golden-path.ts`
    Expected: command exits 0 because all authoritative sources exist
    Evidence: .sisyphus/evidence/task-1-readme-sources.txt

  Scenario: Required caveat sources exist
    Tool: Bash
    Steps: run `test -f .sisyphus/notepads/bigboss-ai-boss-system/learnings.md && test -f .sisyphus/notepads/bigboss-ai-boss-system/issues.md && test -f .sisyphus/notepads/bigboss-ai-boss-system/problems.md && test -f .sisyphus/notepads/bigboss-ai-boss-system/decisions.md`
    Expected: command exits 0 because repo caveat sources are available
    Evidence: .sisyphus/evidence/task-1-readme-caveat-sources.txt
  ```

  **Commit**: YES | Message: `docs(readme): map canonical repo sources` | Files: [README.md, README.zh-CN.md]

- [ ] 2. Define mirrored bilingual README architecture before drafting prose

  **What to do**: Decide and lock one mirrored section structure that both files must follow exactly. Required section coverage: project overview, target users/MVP scope, prerequisites, quickstart, env vars, optional test/demo env vars, local commands, verification commands, demo/replay flow, core routes/flows, runtime modes, repo layout, known limitations/troubleshooting, and language switch link.
  **Must NOT do**: Do not let English and Chinese diverge in structure. Do not add marketing-only sections without developer value. Do not omit caveats to make the project look more mature.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: content architecture and bilingual parity definition
  - Skills: [`offline-guard`] — why needed: maintain repo-truth-only constraints
  - Omitted: [`frontend-ui-ux`] — why not needed: prose structure, not visual UI work

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: [3, 4, 5] | Blocked By: [1]

  **References**:
  - Section scope from Metis review in session `ses_333748365ffeZXzV7yUiP8RjL5`
  - Product route map: `src/components/home-page.tsx:25-43`
  - Runtime/test mode: `playwright.config.ts:3-19`, `app/api/test/reset/route.ts:12-42`
  - Env/startup constraints: `.env.example:1-2`, `src/env.ts:3-28`, `next.config.mjs:1-7`
  - CI verification order: `.github/workflows/ci.yml:27-45`

  **Acceptance Criteria**:
  - [ ] Both README files will use the same section order
  - [ ] The planned section list covers every required topic from the Must Have list above
  - [ ] The structure explicitly includes runtime modes and known limitations

  **QA Scenarios**:
  ```
  Scenario: Section architecture covers all mandatory topics
    Tool: Bash
    Steps: after drafting, run `grep -n "Overview\|Quickstart\|Environment\|Verification\|Demo\|Runtime Modes\|Known Limitations" README.md README.zh-CN.md`
    Expected: all major headings are present in both files
    Evidence: .sisyphus/evidence/task-2-readme-headings.txt

  Scenario: Language switching is explicit
    Tool: Bash
    Steps: run `grep -n "README.zh-CN.md" README.md && grep -n "README.md" README.zh-CN.md`
    Expected: both files link to the other language near the top
    Evidence: .sisyphus/evidence/task-2-readme-language-links.txt
  ```

  **Commit**: YES | Message: `docs(readme): define mirrored bilingual structure` | Files: [README.md, README.zh-CN.md]

- [ ] 3. Draft `README.md` as the English canonical developer guide

  **What to do**: Write the English README using only current repo truth. Cover what BigBoss is, MVP scope, prerequisites, setup, env vars, quickstart, commands, verification, demo/replay, runtime modes, major routes, repo layout, and known limitations/troubleshooting. Mention current caveats honestly, including deterministic file-backed test mode, `.next` cleanup, `PLAYWRIGHT_E2E_PORT`, limited `db:seed`, and evidence/demo behavior.
  **Must NOT do**: Do not claim production readiness, full Stripe integration maturity, or architecture unification not proven by repo state. Do not mention commands not present in `package.json`.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: primary documentation drafting in English
  - Skills: [`offline-guard`] — why needed: keep prose grounded in local truth only
  - Omitted: [`playwright`] — why not needed: drafting only; browser verification happens later

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: [6] | Blocked By: [2]

  **References**:
  - Product framing: `src/components/home-page.tsx:17-24`, `innovation.md:1`
  - Commands: `package.json:6-24`
  - Env: `.env.example:1-2`, `src/env.ts:3-28`, `next.config.mjs:1-7`
  - Verification flow: `.github/workflows/ci.yml:27-45`
  - Demo/replay: `scripts/demo/runtime.ts:89-285`, `scripts/demo/golden-path.ts:49-106`, `prisma/seed.ts`
  - Core app routes: `app/page.tsx`, `app/(onboarding)/onboarding/page.tsx`, `app/dashboard/page.tsx`, `app/dashboard/workers/page.tsx`, `app/apply/page.tsx`, `app/(onboarding)/settings/page.tsx`, `app/inbox/page.tsx`, `app/worker/[workerId]/page.tsx`, `app/worker/[workerId]/submission/page.tsx`
  - Caveats: `.sisyphus/notepads/bigboss-ai-boss-system/learnings.md`, `.sisyphus/notepads/bigboss-ai-boss-system/issues.md`, `.sisyphus/notepads/bigboss-ai-boss-system/problems.md`

  **Acceptance Criteria**:
  - [ ] `README.md` exists and documents all mandatory sections
  - [ ] Every documented command exists in `package.json`
  - [ ] Every required env var matches `.env.example` / `src/env.ts` / `next.config.mjs`
  - [ ] Caveat wording does not overstate runtime maturity

  **QA Scenarios**:
  ```
  Scenario: English README covers canonical commands and env
    Tool: Bash
    Steps: run `grep -n "npm run dev\|npm run lint\|npm run typecheck\|npm run test\|npm run test:e2e\|npm run demo:reset\|npm run demo:seed\|npm run demo:golden-path\|npm run demo:replay\|DATABASE_URL\|STRIPE_SECRET_KEY" README.md`
    Expected: all required commands and env vars appear in the English README
    Evidence: .sisyphus/evidence/task-3-readme-en-coverage.txt

  Scenario: English README documents repo caveats honestly
    Tool: Bash
    Steps: run `grep -n "BIGBOSS_TEST_MODE\|PLAYWRIGHT_E2E_PORT\|.next\|file-backed\|Prisma\|db:seed\|Python 3\|Known limitations" README.md`
    Expected: README includes current runtime/test/demo caveats and limitations
    Evidence: .sisyphus/evidence/task-3-readme-en-caveats.txt
  ```

  **Commit**: YES | Message: `docs(readme): add english developer guide` | Files: [README.md]

- [ ] 4. Draft `README.zh-CN.md` as the Chinese canonical developer guide

  **What to do**: Write the Chinese README as a semantic mirror of `README.md`, preserving the same structure, command coverage, env coverage, runtime notes, route descriptions, and limitations. Use natural Chinese wording while keeping repo facts identical.
  **Must NOT do**: Do not omit caveats present in the English version. Do not paraphrase commands or env keys. Do not turn the Chinese README into product copy only.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: bilingual documentation drafting in Chinese
  - Skills: [`offline-guard`] — why needed: stay grounded in repo truth only
  - Omitted: [`oracle`] — why not needed: not a design review task

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: [6] | Blocked By: [2]

  **References**:
  - Source concept note: `innovation.md:1`
  - English framing reference: `src/components/home-page.tsx:17-24`
  - Command/env/runtime/demo references: same references as Task 3
  - Mirror requirement from Metis session `ses_333748365ffeZXzV7yUiP8RjL5`

  **Acceptance Criteria**:
  - [ ] `README.zh-CN.md` exists and mirrors the English section order
  - [ ] All commands and env keys are copied exactly where appropriate
  - [ ] Chinese README includes runtime modes and known limitations with equivalent meaning

  **QA Scenarios**:
  ```
  Scenario: Chinese README covers canonical commands and env
    Tool: Bash
    Steps: run `grep -n "npm run dev\|npm run lint\|npm run typecheck\|npm run test\|npm run test:e2e\|npm run demo:reset\|npm run demo:seed\|npm run demo:golden-path\|npm run demo:replay\|DATABASE_URL\|STRIPE_SECRET_KEY" README.zh-CN.md`
    Expected: all required commands and env vars appear in the Chinese README
    Evidence: .sisyphus/evidence/task-4-readme-zh-coverage.txt

  Scenario: Chinese README includes equivalent caveats and runtime notes
    Tool: Bash
    Steps: run `grep -n "BIGBOSS_TEST_MODE\|PLAYWRIGHT_E2E_PORT\|.next\|file-backed\|Prisma\|db:seed\|Python 3\|已知限制" README.zh-CN.md`
    Expected: Chinese README includes the same caveat surface area as the English README
    Evidence: .sisyphus/evidence/task-4-readme-zh-caveats.txt
  ```

  **Commit**: YES | Message: `docs(readme): add chinese developer guide` | Files: [README.zh-CN.md]

- [ ] 5. Add repo layout, route map, and verification workflow details without over-specifying architecture

  **What to do**: Ensure both READMEs include a brief but concrete repo layout, route map, and verification workflow section. These sections must help contributors navigate the app and validate changes, while explicitly noting that BigBoss is still a narrow MVP with mixed runtime modes and environment caveats.
  **Must NOT do**: Do not turn this into a full architecture spec. Do not document internal implementation details beyond what helps contributors use and verify the repo.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: structural contributor guidance
  - Skills: [`offline-guard`] — why needed: repo-truth-only doc additions
  - Omitted: [`deep`] — why not needed: narrow contributor docs, not architecture planning

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: [6] | Blocked By: [2]

  **References**:
  - Route entry points: `src/components/home-page.tsx:25-43`
  - Route files: `app/page.tsx`, `app/(onboarding)/onboarding/page.tsx`, `app/dashboard/page.tsx`, `app/dashboard/workers/page.tsx`, `app/apply/page.tsx`, `app/(onboarding)/settings/page.tsx`, `app/inbox/page.tsx`
  - Verification order: `.github/workflows/ci.yml:27-45`
  - Playwright runtime mode: `playwright.config.ts:3-19`
  - Test reset gate: `app/api/test/reset/route.ts:12-42`
  - Limitations: `.sisyphus/notepads/bigboss-ai-boss-system/problems.md:11-15`

  **Acceptance Criteria**:
  - [ ] Both READMEs include a route/flow section that mentions the main user-facing pages
  - [ ] Both READMEs include a brief repo layout or contributor navigation section
  - [ ] Both READMEs include the verification order and current caveats around `.next`, ports, and test mode

  **QA Scenarios**:
  ```
  Scenario: Both READMEs cover route map and verification flow
    Tool: Bash
    Steps: run `grep -n "/onboarding\|/dashboard\|/dashboard/workers\|/apply\|/settings\|/worker/\|/api/health\|npm run lint\|npm run typecheck\|npm run test\|npm run test:e2e" README.md README.zh-CN.md`
    Expected: both files cover the main routes and verification commands
    Evidence: .sisyphus/evidence/task-5-readme-routes-verification.txt

  Scenario: Both READMEs mention limitations instead of hiding them
    Tool: Bash
    Steps: run `grep -n "Known limitations\|已知限制\|.next\|port\|file-backed\|deterministic demo" README.md README.zh-CN.md`
    Expected: both files explicitly document current repo caveats
    Evidence: .sisyphus/evidence/task-5-readme-limitations.txt
  ```

  **Commit**: YES | Message: `docs(readme): document routes and verification flow` | Files: [README.md, README.zh-CN.md]

- [ ] 6. Run bilingual parity and repo-truth validation across both README files

  **What to do**: Perform a strict parity pass between `README.md` and `README.zh-CN.md`. Check mirrored headings, command coverage, env coverage, route coverage, caveat coverage, and language links. Validate that every documented command or env var matches current repo truth and that any `db:seed` mention is carefully scoped.
  **Must NOT do**: Do not accept loose semantic similarity. Do not leave command coverage uneven between languages. Do not let one file omit warnings or limitations found in the other.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: rigorous cross-file review and correctness pass
  - Skills: [`offline-guard`] — why needed: prevent speculative doc claims and external lookup drift
  - Omitted: [`playwright`] — why not needed: shell/text verification is sufficient

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: [7] | Blocked By: [3, 4, 5]

  **References**:
  - Command truth: `package.json:6-24`
  - Env truth: `.env.example:1-2`, `src/env.ts:3-28`, `next.config.mjs:1-7`
  - CI truth: `.github/workflows/ci.yml:27-45`
  - Caveat truth: `.sisyphus/notepads/bigboss-ai-boss-system/learnings.md`, `.sisyphus/notepads/bigboss-ai-boss-system/issues.md`, `.sisyphus/notepads/bigboss-ai-boss-system/problems.md`

  **Acceptance Criteria**:
  - [ ] Both files exist and cross-link correctly
  - [ ] Both files document the same canonical commands and env vars
  - [ ] Both files include runtime modes and known limitations
  - [ ] No documented command or env var contradicts repo truth

  **QA Scenarios**:
  ```
  Scenario: Bilingual parity is command/env complete
    Tool: Bash
    Steps: run `grep -n "npm run dev\|npm run lint\|npm run typecheck\|npm run test\|npm run test:e2e\|npm run demo:reset\|npm run demo:seed\|npm run demo:golden-path\|npm run demo:replay\|DATABASE_URL\|STRIPE_SECRET_KEY" README.md README.zh-CN.md`
    Expected: both files include the same canonical commands and required env vars
    Evidence: .sisyphus/evidence/task-6-readme-parity-commands-env.txt

  Scenario: Bilingual parity is caveat-complete
    Tool: Bash
    Steps: run `grep -n "BIGBOSS_TEST_MODE\|PLAYWRIGHT_E2E_PORT\|.next\|file-backed\|Prisma\|db:seed\|Known limitations\|已知限制" README.md README.zh-CN.md`
    Expected: both files include current runtime and verification caveats
    Evidence: .sisyphus/evidence/task-6-readme-parity-caveats.txt
  ```

  **Commit**: YES | Message: `docs(readme): validate bilingual parity` | Files: [README.md, README.zh-CN.md]

- [ ] 7. Final README polish pass for clarity, scannability, and contributor usability

  **What to do**: Perform the final editorial pass on both files so they are easy to scan from GitHub and useful for both first-time users and contributors. Tighten headings, section intros, bullets, and command blocks while preserving all repo-truth content and caveats.
  **Must NOT do**: Do not remove warnings or nuance for polish. Do not introduce new claims. Do not reorder sections differently between languages.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: final documentation polish
  - Skills: [`offline-guard`] — why needed: maintain truthfulness during polishing
  - Omitted: [`frontend-ui-ux`] — why not needed: GitHub markdown polish, not UI styling

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: [Final Verification Wave] | Blocked By: [6]

  **References**:
  - Product voice: `innovation.md:1`, `src/components/home-page.tsx:17-24`
  - Route map and contributor context: `src/components/home-page.tsx:25-43`
  - Caveats: `.sisyphus/notepads/bigboss-ai-boss-system/problems.md:11-15`

  **Acceptance Criteria**:
  - [ ] Both READMEs remain mirrored after polish
  - [ ] Both READMEs are scannable with short sections, bullets, and command blocks
  - [ ] Language-switch links remain near the top and visible

  **QA Scenarios**:
  ```
  Scenario: README top sections are GitHub-scannable
    Tool: Bash
    Steps: run `grep -n "^# \|^## \|^```" README.md README.zh-CN.md`
    Expected: both files contain structured markdown headings and fenced command blocks throughout
    Evidence: .sisyphus/evidence/task-7-readme-structure.txt

  Scenario: Language links remain visible after final polish
    Tool: Bash
    Steps: run `grep -n "README.zh-CN.md" README.md && grep -n "README.md" README.zh-CN.md`
    Expected: reciprocal links still exist near the top after final edits
    Evidence: .sisyphus/evidence/task-7-readme-language-links.txt
  ```

  **Commit**: YES | Message: `docs(readme): polish bilingual developer docs` | Files: [README.md, README.zh-CN.md]

## Final Verification Wave (4 parallel agents, ALL must APPROVE)
- [ ] F1. Plan Compliance Audit — oracle
- [ ] F2. Code Quality Review — unspecified-high
- [ ] F3. Real Manual QA — unspecified-high (+ playwright if UI)
- [ ] F4. Scope Fidelity Check — deep

## Commit Strategy
- Create 3-5 atomic docs commits rather than one giant commit.
- Recommended split:
  1. `docs(readme): add english developer guide`
  2. `docs(readme): add chinese developer guide`
  3. `docs(readme): document routes runtime modes and caveats`
  4. `docs(readme): validate bilingual parity and polish`
- Keep verification-only artifacts out of commits unless the repo convention explicitly tracks them.

## Success Criteria
- Two top-level README files exist and cross-link.
- Both files are semantically aligned and developer-usable.
- All documented commands, env vars, routes, and caveats match current repo truth.
- The docs make BigBoss understandable to a first-time reader without hiding MVP constraints or runtime caveats.
