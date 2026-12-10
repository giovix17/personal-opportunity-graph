---
name: react-next-performance
description: Use when implementing, reviewing, or refactoring React components, Next.js routes, data fetching, rendering, or bundle performance in this repository.
---

# React and Next.js performance — repository profile

Apply Vercel's React Best Practices as a reference: https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices

## Compatibility is mandatory
- Target the package manifest and lockfile currently in the repository: Next.js `^16.5.0` and React/React DOM `^19.2.6`.
- Verify framework APIs against the installed Next.js 16 and React 19 versions; do not assume older Next.js 14 / React 18 behavior.
- Before adopting an upstream pattern, verify it exists in the installed major/minor version and fits this app's server/client component boundaries.

## Review order
1. Eliminate avoidable request waterfalls; parallelize independent reads.
2. Keep server-only modules, secrets, and database access out of client bundles.
3. Avoid loading large/rarely used workspaces until the user opens them.
4. Reduce unnecessary rerenders and repeated derived work without premature memoization.
5. Keep route handlers explicit about runtime, caching and dynamic data requirements.
6. Preserve cancellation and stale-response protection for fast-changing search and filters.
7. Check bundle impact before adding dependencies; prefer existing packages and platform APIs.

## Next.js 14 Route Handler caching — critical
- In Next.js 14, a `GET` Route Handler can be statically cached/prerendered unless Next detects a dynamic API or the route opts out.
- Database access alone is not a reliable signal that a handler must run at request time.
- Any `GET` that reads personal/workspace data, exports, user-specific search results, or provider-backed content must declare `export const dynamic = "force-dynamic"` unless a deliberately designed, user-safe caching strategy is documented.
- Do not let build-time prerendering call Gemini, OpenAI, Groq, OpenRouter, embedding providers, or other external APIs.
- During build review, inspect the Next route table: personalized API handlers should be marked `ƒ` (runtime), not `○` (static). Check build logs for provider requests.
- Keep truly public immutable content static; do not blanket-disable caching for static assets or public pages.

## Project-specific constraints
- Preserve current functionality and navigation.
- Do not add paid analytics, hosted services, or AI calls for performance improvements.
- Do not cache user-specific or sensitive responses across users or requests.
- Never move authentication checks out of the trusted server boundary.
- Add a focused regression test for behavior changes; measure before claiming a performance gain.

## Completion
Report files changed, the concrete bottleneck addressed, compatibility checked, tests run, and any unmeasured performance hypothesis.
