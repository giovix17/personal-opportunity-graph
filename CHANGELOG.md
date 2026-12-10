# Changelog

## Unreleased — 10 December 2026
- Added GET /api/dashboard/summary using Prisma count/groupBy aggregates.
- Updated the home dashboard to consume the summary response instead of downloading full graph and opportunity collections.
- Added regression contract tests for the summary API and dashboard integration.
- GitHub Actions run #501 passed: 120 tests, Prisma checks, TypeScript and production build.
- No schema migration, production data write, new dependency, or hosting configuration change.
