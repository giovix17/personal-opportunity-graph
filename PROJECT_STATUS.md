# Project Status — Personal Intelligence System

Last verified: 10 December 2026, 18:00 CET.

## Repository baseline
- Repository: giovix17/personal-opportunity-graph.
- Default branch: `main`, HEAD `38e4273fc82fd61e00f516366ea6d6e1585141fe`.
- Integration branch: `integration/phase-1-dashboard-2026-12-10`.
- Integration commit before documentation refresh: `b1f353f9cdd2546d127b2a44b445a55b8d487c33`.
- Draft PR #91: https://github.com/giovix17/personal-opportunity-graph/pull/91.
- PR #91 is mergeable and remains draft; no merge to main has occurred.

## Consolidation
- PR #91 combines the professional UI foundation and the stacked homepage changes from PR #89 and PR #90.
- The only conflict between the prior feature branch and current main was `tests/decision-intelligence.test.cjs`. The integration tree retains the more complete test assertion covering both Daily Intelligence Briefing and Decision Journal in WorkHub.
- PR #70 remains open/draft and its original branch reports a merge conflict with main. PRs #89 and #90 remain open in their original stacked chain.
- PR #88 (Graph Connectivity Intelligence) and PR #86 (Decision Robustness Lab) remain separate candidates; they were not folded into PR #91.
- PR #87 is closed and merged into its target feature branch.

## CI and deployment
- PR #89 source run #500: success.
- PR #90 source run #502: success; 120 tests passed, Prisma generation and disposable PostgreSQL migration checks passed, TypeScript and production build passed.
- Integration PR #91 run #503: in progress at last check; final result pending.
- Netlify preview for PR #91: processing at last check. Existing PR #70 preview is available but shows the pre-#89 homepage and is not proof of the new dashboard deployment.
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
- Login handler has no visible app-level rate limiter. Two API handlers return raw exception messages.
- Free-tier Gemini data-use terms need explicit privacy review before personal content is sent by default.

## Data safety
- No production Neon query, schema mutation, migration, reset, import or write was performed during this audit.
- No secrets or environment values were read or exposed.
- No schema migration is included in PR #91.

## Next verification gates
1. Wait for GitHub Actions run #503 and inspect every job.
2. Verify the exact Netlify Deploy Preview URL and commit for PR #91.
3. Smoke-test login, navigation, dashboard summary and one read-only workspace flow.
4. Review the four moderate dependency advisories and provider privacy implications.
5. Review PR #88 and #86 for deliberate integration; do not merge automatically.
