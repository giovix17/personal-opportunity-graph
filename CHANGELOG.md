# Changelog

## Unreleased — 10 December 2026
- Added GET /api/dashboard/summary using Prisma count/groupBy aggregates.
- Updated the home dashboard to consume the summary response instead of downloading full graph and opportunity collections.
- Added regression contract tests for the summary API and dashboard integration.
- GitHub Actions run #502 passed: 120 tests, Prisma checks, TypeScript and production build.
- No schema migration, production data write, new dependency, or hosting configuration change.

## Opportunity Intelligence — evidence-backed triadic discovery
- Extended deterministic opportunity discovery beyond pairs to three-signal patterns: interest × skill × problem and project × goal × skill.
- A triadic suggestion is emitted only when all three nodes are trusted and at least two relationships between them are explicitly approved.
- Every approved relationship's type, motivation and relevance is surfaced in the opportunity card and retained in saved opportunity scores and experiment blueprints.
- Added tests for triad qualification, rejection of unapproved or insufficient links, duplicate suppression, skill-gap context and provenance retention.
- No AI provider, paid API, new dependency, schema migration or database operation was introduced.
- Opportunity scores remain evidence-coherence indicators, not success probabilities.

## Audit and consolidation — 10 December 2026
- Created `integration/phase-1-dashboard-2026-12-10` and draft PR #91 to consolidate the professional UI base with homepage PRs #89/#90.
- Created a two-parent integration commit based on current main and the tested dashboard head.
- Resolved the single detected branch conflict by preserving the stronger WorkHub integration assertion for Daily Intelligence Briefing and Decision Journal.
- PR #91 fresh CI run #503 and Netlify Deploy Preview were pending at the last verification; no merge or production release.
- Added `AUDIT_FINDINGS.md` and refreshed `PROJECT_STATUS.md` with architecture, data-integrity, dependency, security, privacy and release-gate findings.
- No production database access, schema change, migration or secret modification.
