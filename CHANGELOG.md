# Changelog

## Unreleased — 10 December 2026
- Added GET /api/dashboard/summary using Prisma count/groupBy aggregates.
- Updated the home dashboard to consume the summary response instead of downloading full graph and opportunity collections.
- Added regression contract tests for the summary API and dashboard integration.
- GitHub Actions run #502 passed: 120 tests, Prisma checks, TypeScript and production build.
- No schema migration, production data write, new dependency, or hosting configuration change.

## Audit and consolidation — 10 December 2026
- Created `integration/phase-1-dashboard-2026-12-10` and draft PR #91 to consolidate the professional UI base with homepage PRs #89/#90.
- Created a two-parent integration commit based on current main and the tested dashboard head.
- Resolved the single detected branch conflict by preserving the stronger WorkHub integration assertion for Daily Intelligence Briefing and Decision Journal.
- PR #91 fresh CI run #503 and Netlify Deploy Preview were pending at the last verification; no merge or production release.
- Added `AUDIT_FINDINGS.md` and refreshed `PROJECT_STATUS.md` with architecture, data-integrity, dependency, security, privacy and release-gate findings.
- No production database access, schema change, migration or secret modification.


## Workspace and authentication hardening — 10 December 2026
- Made workspace selection addressable by URL and compatible with browser back/forward navigation.
- Fixed login continuation so a user returns to the requested internal workspace after authentication; external-style redirect targets are rejected.
- Compared login credentials using Node's constant-time comparison primitive and disabled caching for auth responses.
- Added regression coverage for navigation, redirect validation and authentication response behavior.
- Login rate limiting remains a separate open security task; this release does not claim brute-force protection.


## External AI privacy controls — 10 December 2026
- Added a persistent PrivacyPreference record with external AI processing disabled by default.
- Added authenticated GET/PUT preference endpoints with no-store responses and strict boolean validation.
- Enforced fail-closed consent checks centrally before every chat completion and before Gemini embedding requests.
- Added a Settings opt-in/opt-out control, fallback disclosure, and explanation that revocation does not erase previously transmitted data or stored embeddings.
- Added an additive Prisma migration; it is validated only by disposable PostgreSQL CI and has not been applied to Neon.
- Provider connectivity diagnostics remain available because they send only a synthetic technical prompt, not personal workspace content.


## Authentication abuse protection — 10 December 2026
- Added a PostgreSQL-backed atomic login attempt bucket: eight attempts per 15-minute window per client address.
- Client addresses are HMAC-hashed with APP_SECRET before persistence; raw IP addresses are not stored.
- Uses the Netlify-provided client connection IP header and does not trust user-supplied X-Forwarded-For values.
- Returns HTTP 429 with Retry-After after the threshold and clears the bucket after successful authentication.
- The limiter fails closed with HTTP 503 if its persistence layer is unavailable; no process-local rate-limit state is used.
- Added an additive migration and regression tests; production Neon remains untouched.


## Final security gate verification — 10 December 2026
- Added an explicit consent check before optional Tavily market research so user ideas are not sent to external search before consent.
- GitHub Actions run #535 passed on d1db801: PostgreSQL migrations, schema diff, unit/regression tests, TypeScript and production build.
- Netlify Deploy Preview is ready on d1db801; authenticated visual review remains open.


## Personal memory and graph integrity — 10 December 2026
- Added an explicit allowlist of graph node types that can represent personal profile evidence; KNOWLEDGE and unknown types cannot be promoted into personal facts.
- Memory review now excludes KNOWLEDGE/reference nodes and rejects direct API confirmation attempts for non-personal node types.
- Graph discovery excludes KNOWLEDGE nodes and edges touching them, preserving the boundary between study/reference material and the personal profile.
- Graph intelligence ignores rejected and KNOWLEDGE nodes when calculating active hubs, approved connections and isolation metrics, while retaining them in overall inventory counts.
- Added regression tests for knowledge/profile separation, rejected-node handling and graph discovery filters.


## Evidence lineage and opportunity explainability — 10 December 2026
- Archive evidence extraction now preserves individual USER message boundaries and rejects quotes assembled across multiple messages.
- Archive-derived profile nodes record the zero-based source USER-message index. Confirmation reopens the original tagged archive note and revalidates the quote within that exact message before changing the graph node or creating a canonical MemoryFact.
- Confirmed archive facts store the underlying note ID, source title, author role, exact excerpt and message index for future audit.
- Opportunity candidates now distinguish approved graph relationships from unapproved suggestions, expose relationship type/motivation/relevance, and incorporate approved relationship relevance into their internal score.
- Saved opportunities and activated experiment blueprints preserve the connection provenance used to justify the recommendation.
- Older archive facts without a message index remain a known lineage-review backlog; no automatic repair or inferred source index is applied.


## Single-Neon preview safety — 10 December 2026
- Added a server-side read-only guard for Netlify Deploy Preview and branch-deploy contexts.
- Embedded Netlify's build-time `CONTEXT` label into the Next.js server bundle because Netlify's built-in `CONTEXT` variable is build-only and not available to serverless functions at runtime.
- Authenticated preview browsing remains available; non-safe HTTP methods are rejected with HTTP 405 and `Cache-Control: no-store`.
- Login remains exempt so users can authenticate; the existing rate limiter writes only HMAC-hashed authentication-attempt metadata.
- Updated preview guidance and regression tests for the single-Neon operating model. No migration or production data write.


## Opportunity Intelligence — evidence-backed triadic discovery
- Extended deterministic opportunity discovery beyond pairs to three-signal patterns: interest × skill × problem and project × goal × skill.
- A triadic suggestion is emitted only when all three nodes are trusted and at least two relationships between them are explicitly approved.
- Every approved relationship's type, motivation and relevance is surfaced in the opportunity card and retained in saved opportunity scores and experiment blueprints.
- Added tests for triad qualification, rejection of unapproved or insufficient links, duplicate suppression, skill-gap context and provenance retention.
- No AI provider, paid API, new dependency, schema migration or database operation was introduced.
- Opportunity scores remain evidence-coherence indicators, not success probabilities.


## Memory source lineage — review transparency
- Memory Review now resolves the title of each source note for archive-derived candidates and displays the original USER message index alongside the exact evidence excerpt.
- The source lookup is restricted to notes tagged as ChatGPT archives and selects only note ID and title; the full archived conversation is not returned to the browser.
- Missing source titles are surfaced as a provenance warning; confirmation still revalidates the original note, message index and exact quote inside the existing transaction.
- Added regression tests for archive-tag filtering, minimal source selection and visible provenance.
- No schema migration, production data access, external provider call or new dependency.


## Opportunity evidence lineage — 10 December 2026
- Added source citations to opportunity evidence: archive note title, original USER message index and stored evidence excerpt.
- Source lookup is restricted to notes tagged `#chatgpt-archive` and selects only ID/title; archive content is not returned to the browser.
- Preserved enriched evidence in saved opportunity scores and activated experiment blueprints.
- Added regression tests for archive scoping, data minimization, UI display and persistence paths.
- No schema migration, production Neon access, new dependency or paid provider.


## Personal Life Assistant — 10 December 2026
- Chat now defaults to a dedicated Personal Life Assistant persona with practical, non-judgmental support across life domains.
- Assistant context now includes recent decision history and lessons, enabling reflection on expected versus actual outcomes.
- Home dashboard and navigation now foreground the personal assistant.
- External AI consent, free-only provider routing and no-automatic-write boundaries remain in force.
- Added regression coverage for assistant mode, context, autonomy and privacy.


## Personal Life Command Center — 10 December 2026
- Added persistent life goals, personal tasks, calendar events, recurring routines, routine check-ins and daily plans.
- Added a daily command center to the home dashboard with carry-over handling, routine consistency, calendar, goal progress, decision reviews, skills and confirmed-memory sources.
- Added a deterministic daily planner that uses actual tasks, overdue work, decisions, routines and fixed events; no external AI provider is called by the life operations API.
- Added explicit actions for task completion/rescheduling, routine check-ins, goal progress and event management; overlapping calendar events are rejected.
- Expanded Personal Life Assistant context to include goals, routines, life tasks, upcoming events and the latest daily plan.
- Added a direct decision-journal deep link and regression tests.
- Migration adds six new models/tables. No production migration or deployment was performed.


## Proactive Life Intelligence — 10 December 2026
- Added a context-aware morning/day/evening briefing with carry-over alerts, overdue work, upcoming decisions/events, routine reminders, a suggested next action and a reflection prompt.
- Added a weekly review summarizing completed/open tasks, carried work, routine consistency, reviewed decisions and active goals, with a grounded next-week suggestion.
- Added a Netlify Deploy Preview fixture with synthetic sample content. In deploy-preview/branch-deploy context the Life Command Center endpoint returns the fixture before making any database query.
- Preview UI clearly labels demo content and avoids write requests; server-side preview guard remains authoritative.
- No new dependencies, paid APIs, production DB access, migration, merge or deployment.
