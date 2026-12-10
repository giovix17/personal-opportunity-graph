# Audit Findings — Personal Intelligence System

Last verified: 10 December 2026.

## 1. Git and release state
- Draft PR #91 consolidates the professional UI foundation and homepage/performance stack from PRs #89 and #90.
- The prior feature branch had one conflict with current main: `tests/decision-intelligence.test.cjs`. The integration branch retains the more complete assertion covering both Daily Intelligence Briefing and Decision Journal.
- PR #91 is not merged. Its fresh CI and Netlify preview must complete before further release decisions.
- PRs #88 and #86 remain separate; no automatic merge was performed.
- Netlify is the authorized preview/development platform. A Vercel preview is not a substitute.

## 2. Application architecture
- Next.js 16 / React 19 / TypeScript / Tailwind, Prisma 5, PostgreSQL, pgvector and pg_trgm.
- Single-user workspace with global signed-cookie protection in `src/proxy.ts`.
- Sidebar groups: Create, Execute, Growth, Explore; specialist tools are loaded dynamically.
- Workspace selection is URL-addressable and synchronized with browser history; refresh and deep links restore the selected section.
- Chat completion routes through Gemini, Groq and OpenRouter. OpenAI API billing is intentionally disabled.
- Embeddings currently use Gemini only with a fixed 1536-dimensional vector space; no cross-provider embedding fallback exists.

## 3. Data model and migration safety
- `Task.projectId` is a scalar without a declared Prisma Project relation or referential constraint.
- `Opportunity.scores`, `mvpFeatures` and `linkedNodeIds` are serialized String fields; any normalization needs a compatibility/backfill plan.
- The PostgreSQL baseline migration explicitly says it is for clean databases only. GitHub CI runs migrations against a disposable PostgreSQL service; this does not prove production Neon migration-history compatibility.
- Production Neon schema, migration history, backup and restore were not inspected. No production query or write was performed.

## 4. Security and privacy
- Login uses APP_SECRET as the password and creates a signed HMAC session cookie with HttpOnly, SameSite=Strict, Secure in production and a 30-day max age.
- Login attempts are throttled by a PostgreSQL-backed atomic bucket (8 attempts / 15 minutes). The client address is HMAC-hashed with APP_SECRET; Netlify's client-IP header is used and X-Forwarded-For is not trusted. If the limiter database is unavailable, login fails closed with 503.
- `/api/briefing` and `/api/market` return caught exception messages to callers. Replace with generic public errors and sanitized server-side diagnostics.
- The free Gemini Developer API tier says submitted content may be used to improve Google's products. The application sends personal notes, projects, skills and opportunities to Gemini chat and embedding endpoints. This requires informed opt-in, data minimization/redaction, or a provider/plan with acceptable data terms. Source: https://ai.google.dev/gemini-api/docs/pricing
- OpenRouter's `openrouter/free` routes dynamically among available free models. Free tier limits and provider/model availability can change; verify the data policy of the selected provider. Source: https://openrouter.ai/collections/free-models

## 5. Dependencies and CI
- npm audit artifact from run #502: four moderate advisories in Cheerio / cheerio-select / css-select / css-what; zero high and zero critical.
- The workflow captures the report using `npm audit --json || true`; findings do not block CI.
- Existing CI includes npm ci, Prisma generate, disposable PostgreSQL migration and schema checks, Node tests, TypeScript and production build.
- No lint job, Playwright E2E suite or visual regression job is configured.

## 6. Functional overlap to review
- `/api/briefing` is an AI-generated free-text daily focus using project/task/skill/note context.
- `/api/intelligence/daily-briefing` is a deterministic operational summary including open tasks and due decision reviews.
- These are not identical implementations, but their names and UI entry points should make the distinction explicit.

## 7. Priority actions
1. Complete PR #91 CI and exact Netlify preview verification.
2. Resolve privacy/consent behavior for external AI processing before broadening personal-memory inference.
3. Fix raw API error disclosure and add login throttling.
4. Review and resolve the four moderate dependency advisories.
5. Add URL-addressable navigation and Playwright core journeys.
6. Plan additive data-integrity improvements only after a read-only production schema/migration audit and explicit approval.


## Remediations applied after the initial audit
- `POST /api/briefing`: replaced raw exception responses with a generic 503 response, no-store caching, and sanitized server logging.
- `POST /api/market`: added Zod input bounds (3–2000 characters), response validation, generic error responses, and a system/user prompt boundary that treats idea text and external web research as untrusted input. Tavily remains optional and is called only when `TAVILY_API_KEY` is configured; its cost and data terms must be checked before enabling it.
- Added `tests/api-error-safety.test.cjs`; both regression checks passed locally with Node's test runner (2/2). Full GitHub Actions validation for the latest commit is still queued.
- PR #88 Graph Connectivity Intelligence should not be integrated unchanged: its aggregation route excludes rejected nodes but does not apply the archive-KNOWLEDGE visibility exclusion used by `/api/graph` and `/api/dashboard/summary`. This can distort connectivity totals. Align the filters before integration.
- PR #86 Decision Robustness Lab is a separate, additive UI improvement with its own successful test run; it can be considered after PR #91's current pipeline and preview are verified.


## Follow-up hardening — 10 December 2026
- Workspace navigation now synchronizes the selected workspace with the URL and browser history; invalid workspace identifiers are ignored.
- Login compares equal-length credential buffers with Node's constant-time comparison primitive and marks authentication responses as non-cacheable.
- Login restores the requested internal workspace after successful authentication, while rejecting protocol-relative and backslash-based redirect destinations.
- Regression tests cover the navigation contract, authentication comparison, no-store responses and redirect validation.
- Login rate limiting remains unresolved: do not treat this change as brute-force protection. A durable, serverless-compatible limiter still requires a reviewed persistence or edge-control design.
- The latest CI run for the current HEAD is still in progress; no production deployment or merge has been performed.


## Remediations added on the integration branch — 10 December 2026
- External AI consent is stored in PrivacyPreference and enforced by the shared completion client and embedding helper. Settings allows opt-in and revocation; diagnostics use only a synthetic prompt. Revocation does not erase previously transmitted provider data or already stored vectors.
- Semantic note search now falls back to local keyword search when consent is off or the free embedding provider is unavailable.
- Login brute-force protection now uses a PostgreSQL atomic upsert with a 15-minute window and eight attempts per client address; addresses are stored only as keyed HMAC digests.
- Additive migrations for PrivacyPreference and AuthRateLimit are part of the PR branch. They have not been applied to Neon; a production rollout requires a separately approved migration plan.
- The CI run on the initial privacy-control commit exposed a migration/schema default mismatch and two outdated regression assertions. These were corrected in follow-up commits; the latest branch validation must be green before the phase is accepted.


## Verification after security/privacy hardening — 10 December 2026
- GitHub Actions run #535 passed on integration HEAD d1db801: disposable PostgreSQL migrations, migration/schema diff, all Node tests, TypeScript and production build.
- Netlify Deploy Preview reports ready on the exact same HEAD d1db801. Authenticated visual/interaction review has not yet been performed.
- External AI consent is checked before the optional Tavily request in market analysis as well as before shared chat completions and embeddings.
- The latest known npm audit remains four moderate findings in the Cheerio selector dependency chain (css-what < 8.1.0); no high or critical findings were reported. The straightforward npm remediation requires a major downgrade of Cheerio, so it is not being forced without a compatibility review.


## Additional provenance controls — 10 December 2026
- Confirmed archive-derived memories are now revalidated against one exact USER message in the original archive note, not merely against concatenated USER text.
- The canonical MemoryFact stores source note ID, source title and zero-based USER-message index. Missing or stale evidence blocks confirmation with a conflict response.
- Opportunity generation and activation use approved graph edges only for relationship-strength scoring; unapproved AI suggestions cannot strengthen the recommendation.
- Candidate explanations expose the approved relationship's type, rationale and recorded relevance. The same provenance is persisted with saved opportunities and experiment blueprints.
- CI run #549 passed on commit 56610a1, including unit tests, TypeScript and production build. Production Neon remains unchanged.
