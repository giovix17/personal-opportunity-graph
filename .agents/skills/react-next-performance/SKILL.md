---
name: react-next-performance
description: Use when implementing, reviewing, or refactoring React components, Next.js routes, data fetching, rendering, or bundle performance in this repository.
---

# React and Next.js performance — repository profile

Apply Vercel's React Best Practices as a reference: https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices

## Compatibility is mandatory
- Target Next.js 14.2.x and React 18.3.x, as declared in `package.json`.
- Do not use React 19-only APIs or assumptions, Next.js 15/16 conventions, or undocumented framework features.
- Before adopting an upstream pattern, verify it exists in the installed major/minor version and fits this app's server/client component boundaries.

## Review order
1. Eliminate avoidable request waterfalls; parallelize independent reads.
2. Keep server-only modules, secrets, and database access out of client bundles.
3. Avoid loading large/rarely used workspaces until the user opens them.
4. Reduce unnecessary rerenders and repeated derived work without premature memoization.
5. Keep route handlers explicit about runtime, caching and dynamic data requirements.
6. Preserve cancellation and stale-response protection for fast-changing search and filters.
7. Check bundle impact before adding dependencies; prefer existing packages and platform APIs.

## Project-specific constraints
- Preserve current functionality and navigation.
- Do not add paid analytics, hosted services, or AI calls for performance improvements.
- Do not cache user-specific or sensitive responses across users or requests.
- Never move authentication checks out of the trusted server boundary.
- Add a focused regression test for behavior changes; measure before claiming a performance gain.

## Completion
Report files changed, the concrete bottleneck addressed, compatibility checked, tests run, and any unmeasured performance hypothesis.
