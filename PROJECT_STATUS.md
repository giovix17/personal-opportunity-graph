# Project Status — Personal Intelligence System

Last verified: 10 December 2026.

## Repository baseline
- Repository: giovix17/personal-opportunity-graph.
- Default branch: `main`, HEAD `38e4273fc82fd61e00f516366ea6d6e1585141fe`.
- Integration branch: `integration/phase-1-dashboard-2026-12-10`.
- Draft PR #91: https://github.com/giovix17/personal-opportunity-graph/pull/91.
- Integration PR is mergeable, remains draft and has not been merged into main.

## Consolidation
- PR #91 combines the professional UI foundation and the stacked homepage changes from PR #89 and PR #90.
- The only conflict between the prior feature branch and current main was `tests/decision-intelligence.test.cjs`. The integration tree retains the more complete test assertion covering both Daily Intelligence Briefing and Decision Journal in WorkHub.
- PR #70 remains open/draft and its original branch reports a merge conflict with main. PRs #89 and #90 remain open in their original stacked chain.
- PR #88 (Graph Connectivity Intelligence) and PR #86 (Decision Robustness Lab) remain separate candidates; they were not folded into PR #91.
- PR #87 is closed and merged into its target feature branch.

## CI and deployment
- PR #89 source run #500: success.
- PR #90 source run #502: success; 120 tests passed, Prisma generation and disposable PostgreSQL migration checks passed, TypeScript and production build passed.
- Integration run #503 on the initial consolidation commit: success; all workflow steps passed, including 120 tests, Prisma migration/schema checks, TypeScript and production build.
- Documentation refreshes triggered runs #504 and #505; both were queued at the last status check. The latest commit still requires a final green CI result.
- Netlify Deploy Preview for the integration branch reported ready for commit `073a39e1c7304d2786273dd12d0837e226bb921d`: https://deploy-preview-91--personal-opportunity-graph.netlify.app/
- The preview status is verified, but the page was not visually smoke-tested in this session. The existing PR #70 browser tab shows an older homepage.
- Vercel status is not a substitute for Netlify verification. No production deployment was requested or performed.

## Stack observed on integration branch
- Next.js 16.x, React 19.x, TypeScript, Tailwind CSS.
- Prisma 5.x with PostgreSQL, pgvector and pg_trgm.
- Node.js 22 in GitHub Actions.
- Authentication uses `src/proxy.ts`, APP_SECRET and a signed `pog_auth` cookie.
- Chat completion providers: Gemini, Groq and OpenRouter through an OpenAI-compatible client; OpenAI API billing is intentionally disabled.
- Embeddings: Gemini only, fixed at 1536 dimensions.

## Audit findings
- Main's existing AGENTS.md is stale relative to package.json and current hosting direction; integration branch corrects stack and Netlify-first instructions.
- Prisma schema has no declared Project relation for Task.projectId; Opportunity scores, mvpFeatures and linkedNodeIds are serialized String fields.
- Workspace navigation is local React state, without URL deep links or refresh restoration.
- npm audit run #502: four moderate advisories in the Cheerio dependency chain, zero high and zero critical; current workflow captures but does not gate on findings.
- Full audit details are in `AUDIT_FINDINGS.md`.

## Data safety
- No production Neon query, schema mutation, migration, reset, import or write was performed during this audit.
- No secrets or environment values were read or exposed.
- No schema migration is included in PR #91.

## Next verification gates
1. Confirm the latest docs-only CI run completes successfully.
2. Open the Netlify preview and smoke-test login, navigation, dashboard summary and one read-only workspace flow.
3. Review the four moderate dependency advisories and provider privacy implications.
4. Review PR #88 and #86 for deliberate integration; do not merge automatically.


## Security and privacy follow-up — 10 December 2026
- External AI processing is opt-in and enforced server-side for chat and embeddings. Keyword note search remains available when AI is disabled.
- Login throttling uses durable PostgreSQL state across serverless instances and fails closed if the rate-limit store is unavailable.
- New additive migrations are pending deployment approval; production Neon has not been modified.
- Current integration work remains in draft PR #91. Do not merge or deploy production without explicit approval.


## Single-Neon preview safety — 10 December 2026
- Adopted a single-Neon-database development policy; no additional database is required for read-only preview browsing.
- Netlify's build-time deploy context is embedded as a non-secret Next.js server-bundle value.
- Authenticated Deploy Preview and branch-deploy requests allow safe HTTP methods only; application mutation requests receive HTTP 405 with no-store headers.
- Login remains available and continues to use the existing PostgreSQL-backed HMAC-hashed rate limiter, which stores authentication metadata only.
- Preview mode does not validate write flows or authorize migrations. Never run migrations, resets, seeds, imports, or destructive scripts from previews.
- No Neon data, schema, credentials, or production hosting settings were changed.


## Opportunity Intelligence — triadic discovery — 10 December 2026
- Added deterministic three-signal discovery for interest × skill × problem and project × goal × skill patterns.
- Triads require three trusted graph nodes and at least two approved graph edges; unapproved suggestions cannot complete a triad.
- All approved edge type, motivation and relevance details are shown in the UI and persisted with saved opportunities and experiment blueprints.
- Added regression coverage for triad qualification, provenance, duplicates and skill-gap context.
- No database schema change, migration, new dependency, paid API or production data access was performed.
- PR #102 single-Neon preview safety CI run #582 passed. PR #103 triadic discovery is awaiting its own CI result.
- No changes were merged to main and no production deployment occurred.


## Memory source lineage review — 10 December 2026
- Memory Review resolves the title for archive-derived candidate source notes and displays it with the original USER message index and exact excerpt.
- The GET endpoint selects only archive note ID and title; full conversation content remains server-side and is revalidated only during the explicit confirmation transaction.
- Missing titles are visible as a provenance warning; no automatic repair or inferred source is applied.
- Regression tests cover archive-tag scoping and data minimization.
- PR #103 triadic opportunity CI run #583 exposed one test-contract assertion mismatch (implementation preserves `connections` with a space in the activation route); the test was corrected on the PR branch and CI is rerunning.
- This memory lineage work is in draft PR review and has not been merged or deployed.


## Opportunity source citations — 10 December 2026
- Draft PR adds archive source title, original USER message index and stored evidence excerpt to each archive-derived opportunity signal.
- Saved opportunities and activated experiment blueprints retain the enriched evidence references.
- The source lookup selects only archive note ID/title and never returns full note content to the browser.
- Regression tests cover the lineage contract and UI/persistence wiring; CI verification is pending.
- No schema migration, production Neon read/write, new dependency, paid API, merge or production deployment.


## Personal Life Assistant — 10 December 2026
- Draft branch introduces a life-oriented default chat persona, recent decision context, and dashboard/navigation language oriented around daily personal support.
- The assistant remains subject to existing external-AI consent and free-provider-only policy. It can propose next steps but does not claim to create tasks or reminders.
- Regression test added for mode selection, decision context, autonomy boundaries and privacy guard.
- No schema migration, new dependency, paid API, production database access, merge or deployment.


## Personal Life Command Center — 10 December 2026 (draft PR)
- Introduces six persisted domain models: LifeGoal, LifeTask, CalendarEvent, LifeRoutine, RoutineLog and DailyPlan.
- Adds `/api/life/command-center` for read-only daily aggregation and validated user-initiated writes.
- Adds timezone-aware date boundaries, carry-over visibility, routine history/streaks, calendar overlap prevention and deterministic daily scheduling around fixed events.
- Makes the Life Command Center the first module on the home dashboard; adds direct decision-journal navigation.
- Extends assistant context with personal tasks, active goals, routines, upcoming calendar events and saved daily plan.
- No paid AI, external calendar connector, or new package. No production Neon access, migration, merge to main or deploy.
- Deploy Preview write methods remain blocked by the existing read-only preview policy. The new migration must be reviewed and explicitly authorized before production use.


## Proactive Life Intelligence & Preview — 10 December 2026
- Daily briefing now adapts to morning, daytime and evening, with contextual signals and a reflection prompt.
- Weekly review derives progress from completed tasks, open/carry-over work, routine consistency and decision reviews.
- Netlify Deploy Preview uses synthetic fixture data for the Life Command Center, avoiding all database reads for this new domain while the live Neon schema has not been migrated.
- Preview mutations remain disabled in the UI and blocked by the server-side read-only proxy guard.
- GitHub CI validates migration/schema integrity, tests, type checking and production build. Actual Netlify deploy URL must still be verified before sharing a usable preview.
