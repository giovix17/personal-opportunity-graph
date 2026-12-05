---
name: testing-verification
description: Use when adding features, fixing bugs, changing data flows, reviewing pull requests, or preparing a release.
---

# Testing and verification

Use test-first practices from Superpowers: https://github.com/obra/superpowers/tree/main/skills/test-driven-development

## Required loop
- Define the behavior and invariant before implementation.
- Add a test that fails for the intended reason.
- Make the smallest change that passes.
- Refactor only while tests remain green.
- Run the focused test, then the relevant suite and static/build checks.
- Inspect the final diff and test coverage for missing edge cases.

## Repository commands
- Existing test script: `npm test` (Node test runner over `tests/*.test.cjs`).
- Build script: `npm run build` (Prisma client generation followed by Next build).
- Use `npx tsc --noEmit` and `npx prisma validate` when the environment and dependencies are available.
- Do not claim these checks ran if only source inspection was possible.

## Data-sensitive test cases
Where relevant, test empty, malformed, duplicate, stale, unauthorized, partial and conflicting records. Test idempotency and pagination bounds. Ensure assistant-authored text cannot become user evidence. Use fixtures, never production records.

## Next.js request-time data checks
- Add a regression assertion for every database-backed or provider-backed `GET` Route Handler that must remain request-time only.
- Verify it exports `dynamic = "force-dynamic"` (or document an equally safe explicit strategy).
- Inspect `next build` output and ensure personal-data API routes are runtime functions (`ƒ`), not static routes (`○`).
- Check build logs for external AI/provider calls. A build must not consume user AI quotas or materialize personal records into static artifacts.
- Keep these tests source-based and deterministic; never call production APIs from CI.

## Completion claims
Separate passed, failed, skipped and not-run checks. A successful typecheck is not proof of runtime correctness; a successful build is not proof of production behavior.
