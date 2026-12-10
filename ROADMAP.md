# Roadmap — Personal Intelligence System

## Product direction

Evolve the Personal Opportunity Graph into a private Personal Intelligence System that can organize user-authored knowledge, distinguish facts from hypotheses, identify meaningful opportunities, support decisions, and turn approved decisions into executable plans.

Preserve the existing product model and working capabilities. Prefer additive, testable improvements over broad rewrites.

## Delivery rules

- Develop and review through GitHub branches and Netlify Deploy Previews only.
- Keep `main` unchanged until the user explicitly approves a merge.
- No production release, production Neon reads/writes, schema migration, secret changes, or hosting configuration changes without explicit authorization.
- No paid APIs, paid plans, or new recurring costs.
- AI-derived personal information remains a hypothesis until the user confirms it.
- Preserve provenance, timestamps, confidence, confirmation state, valid-time boundaries, and revision history.
- Every phase must have regression tests, CI, an exact-commit Netlify preview check, and a reviewed diff before it is considered complete.

## Phase 0 — Stabilize the integration baseline

**Status: CI passed; preview deployed; visual/runtime review outstanding.**

- [x] Consolidate the professional UI and dashboard performance work in draft PR #91.
- [x] Verify GitHub Actions on PR #91 HEAD `ff04d00`.
- [x] Verify Netlify Deploy Preview checks on the same commit.
- [x] Add defense-in-depth session validation to the archive-audit endpoint.
- [ ] Complete an authenticated visual and interaction review of the Netlify preview.
- [ ] Review the remaining PR dependency chain before any merge decision.

**Exit gate:** CI green, exact Netlify preview verified, core flows reviewed, no unresolved high-impact regression. PR #91 remains unmerged until explicit user approval.

## Phase 1 — Security, privacy, and operational reliability

**Status: server-enforced consent and durable login throttling implemented; CI and exact Netlify preview are green. Authenticated interaction review and production migration approval remain pending.**

1. **External AI data controls**
   - [x] Make it explicit when personal notes, projects, skills, or opportunities are sent to external AI providers.
   - [x] Provide a clear opt-in/opt-out control and enforce it server-side, not only in the UI.
   - [x] Default to denied when the preference row is missing or the database cannot be reached.
   - [x] Apply the same gate to chat completions and embedding generation.
   - [x] Gate optional Tavily market research before any user idea is sent externally.
   - Keep deterministic and local/database-backed workflows useful when AI processing is disabled.
   - Do not silently change providers or send private content to a provider whose data terms have not been accepted.
2. **Authentication hardening**
   - [x] Add PostgreSQL-backed atomic login throttling across serverless instances; do not rely on process-local memory as a security boundary.
   - Keep generic public errors and avoid logging credentials, cookies, or personal payloads.
   - Verify session expiry, cookie flags, and authorization on sensitive API routes.
3. **Dependency security**
   - Review the four previously observed moderate Cheerio dependency advisories.
   - Upgrade only to compatible versions, inspect the lockfile diff, and rerun tests/build.
4. **API reliability**
   - Keep input validation bounded, public errors generic, and diagnostics sanitized.
   - Add regression coverage for authorization, rate limiting, and provider-disabled behavior.

**Exit gate:** AI processing is explicitly controlled server-side; login abuse protection has a deployment-compatible design; dependency findings are resolved or documented with accepted risk; CI and preview pass.

## Phase 2 — Personal Intelligence and evidence-aware memory

- Consolidate the memory model around user-authored facts, events, relations, contradictions, and source references.
- Keep assistant-generated suggestions, study notes, hypotheticals, and imported assistant text separate from confirmed personal facts.
- [x] Add consistent evidence, provenance, confidence, freshness, and confirmation-state presentation in Memory Review, including archive source title, original USER message index and exact evidence excerpt.
- [ ] Add source-lineage repair/review tooling for older archive-derived facts created before message-index provenance was available.
- Improve temporal reasoning: what was true, when it was true, when it was learned, and whether it has since changed.
- Make archive processing resumable, idempotent, inspectable, and safe when AI providers are unavailable.
- Audit graph filters and metrics so archived knowledge and rejected nodes are handled consistently.

**Exit gate:** memory claims are traceable to source evidence; user confirmation is explicit; repeated processing does not create duplicates; deterministic search remains available without embeddings.

## Phase 3 — Opportunity Intelligence

- Generate opportunities only from sufficiently grounded user interests, problems, skills, goals, and explicit ideas.
- Explain every opportunity with its source evidence, assumptions, confidence, missing information, and validation status.
- Separate discovery, evaluation, validation, approved, paused, and rejected states.
- Compare opportunities using transparent criteria rather than unsupported precision.
- Add lightweight validation experiments and user feedback loops.
- [x] Discover evidence-backed three-signal opportunity patterns (interest × skill × problem; project × goal × skill) only when at least two relationships are explicitly approved.
- [x] Preserve every approved relationship's type, rationale, and relevance when displaying, saving, or activating a multi-signal opportunity.
- [x] Add regression coverage proving unapproved suggestions cannot complete a triadic opportunity.
- [ ] Extend source lineage from displayed graph signals back to the exact original user-authored archive message in the opportunity detail view.

**Exit gate:** every suggested opportunity is explainable and editable; no hypothesis is silently promoted into an approved project.

## Phase 4 — Decision Intelligence

- Build on the existing Decision Journal and Decision Robustness Lab rather than creating duplicate decision systems.
- Capture the decision, alternatives, constraints, evidence, uncertainty, expected outcomes, and review date.
- Support scenario and sensitivity analysis with visible assumptions.
- Compare predicted outcomes with actual outcomes to improve future decision quality.

**Exit gate:** decisions are auditable, assumptions are visible, and post-decision reviews can be completed without external paid services.

## Phase 5 — Execution Planner

- Convert user-approved opportunities and decisions into projects, milestones, tasks, dependencies, and review points.
- Preserve links back to the originating evidence and decision.
- Detect blockers and overloaded plans without inventing urgency.
- Provide a compact daily/weekly execution view and deterministic progress summaries.

**Exit gate:** plans are actionable, editable, linked to their origin, and resilient to refresh/re-entry.

## Phase 6 — Skill and Learning Intelligence

- Distinguish demonstrated skills from topics studied, interests, and AI-inferred capabilities.
- Map project requirements to skill gaps with evidence and confidence.
- Recommend practical learning paths and small portfolio projects.
- Track practice and demonstrated outputs, not just self-reported completion.

**Exit gate:** skill levels are evidence-based and user-correctable; learning paths connect to real goals and projects.

## Phase 7 — Workspace UX and quality engineering

- Replace local-only workspace selection with URL-addressable navigation while preserving existing shortcuts.
- Review responsive hierarchy, loading/empty/error states, keyboard access, and information density.
- Add Playwright coverage for login, dashboard, memory, graph, opportunity, decision, and execution journeys.
- Add visual regression coverage for desktop and mobile breakpoints where reliable.
- Add deployment health checks and a tested rollback runbook.

**Exit gate:** core journeys are repeatably testable; deep links and refresh preserve workspace context; accessibility and responsive checks pass.

## Phase 8 — Carefully bounded autonomous assistance

- Introduce agents only for narrow, reviewable tasks with explicit permissions.
- Require user approval before external side effects, publishing, sending, deleting, spending, or modifying important records.
- Show the plan, inputs, evidence, actions, and result for each agent run.
- Support cancellation, retries, audit history, and safe failure.
- Keep autonomous execution optional; the core product must remain useful without it.

**Exit gate:** every agent action is permission-bounded, auditable, reversible where possible, and covered by failure-path tests.

## Immediate next work queue

1. Finish authenticated visual/interaction review of PR #91's exact Netlify preview.
2. Complete memory provenance review, including canonical fact lifecycle and conflict resolution UX.
3. Validate the external-AI consent and login-throttling migrations and server gates on CI and the exact Netlify preview; production migration remains separately gated.
4. Reassess the Cheerio advisory chain and update only with a tested compatible resolution.
5. Extend opportunity evidence to exact archive source citations and source freshness.
6. Start URL-addressable workspace navigation after the Phase 1 security/privacy gates are addressed.

## Definition of done

A roadmap item is not complete because code was committed. It is complete only when the diff is reviewed, tests and build pass, data/privacy implications are understood, the exact Netlify preview is verified, and remaining limitations are documented.


## Evidence-first memory and opportunity transparency — 10 December 2026
- [x] Preserve USER message boundaries during archive evidence extraction; a citation must match one original USER message.
- [x] Store the zero-based USER-message index on archive-derived graph candidates.
- [x] Revalidate the original archive note, archive tag, message index and exact excerpt inside the confirmation transaction before promoting a hypothesis to a confirmed memory fact.
- [x] Persist the canonical source note ID, original source title, USER author and message index on the confirmed fact.
- [x] Expose the exact approved graph connection (type, rationale and relevance) behind an opportunity candidate.
- [x] Ignore unapproved edges when scoring opportunity evidence and retain connection provenance when saving or activating an experiment.
- [x] Discover triadic opportunity patterns only from trusted signals connected by at least two approved edges.
- [x] Preserve all approved relationship details through the opportunity card, saved record and experiment blueprint.
- [ ] Add source-lineage repair/review tooling for older archive-derived facts created before message-index provenance was available.


## Opportunity source citations — 10 December 2026
- [x] Resolve archive note titles for opportunity evidence using only tagged note IDs and titles; never expose the full archive note content.
- [x] Display the original USER message index and stored evidence excerpt alongside each archive-derived signal in the opportunity radar.
- [x] Preserve source lineage in saved opportunity evidence and activated experiment blueprints.
- [ ] Verify source references end-to-end in an authenticated Netlify Deploy Preview; preview mutation endpoints remain blocked by the single-Neon safety policy.


## Personal Life Assistant — 10 December 2026
- [x] Make the life-assistant persona the default chat experience, with guidance spanning personal life, study, work, projects, habits, relationships, wellbeing and decisions.
- [x] Add recent decision choices, confidence, expected/actual outcomes and lessons to the assistant's contextual reasoning.
- [x] Distinguish current recorded context from historical memories and hypotheses; avoid assuming older goals remain current.
- [x] Keep external-AI consent enforcement and free-provider-only routing unchanged; assistant does not claim to write tasks or reminders.
- [ ] Expand from contextual conversation to explicit, user-approved actions and reviewable personal routines.


## Personal Life Command Center — 10 December 2026
- [x] Add persistent personal goals, standalone life tasks, routines/check-ins, calendar events and daily plans.
- [x] Add a daily command-center dashboard as the first home module, with overdue/carry-over visibility, routine consistency, upcoming events, goals, decisions, skill gaps and confirmed-memory provenance.
- [x] Generate deterministic, user-configurable daily plans using existing work, decisions, routines and fixed calendar events; preserve event boundaries and insert breaks.
- [x] Add explicit task completion/defer, routine check-in, goal progress and event management actions.
- [x] Feed the life assistant with current goals, personal tasks, routines, upcoming events and the latest saved plan.
- [x] Add deep linking to the decision journal and regression coverage.
- [ ] Integrate external calendar providers only after a privacy/permission review; current calendar is manually managed inside the workspace.
- [ ] Enable production writes only after the single-Neon migration is reviewed and explicitly authorized.


## Proactive Life Intelligence — 10 December 2026
- [x] Add context-aware daily briefing (morning / daytime / evening) with overdue work, carry-over, decision reviews, upcoming events, routine check-ins, one suggested next action and a reflection prompt.
- [x] Add weekly review based on completed/open/carry-over tasks, routine target consistency, reviewed decisions and active goals.
- [x] Keep the proactivity engine deterministic and grounded in persisted user activity; no external AI calls or paid services.
- [x] Add isolated synthetic demo data for Netlify Deploy Preview so the Life Command Center can be viewed without querying new life-domain tables in production Neon.
- [x] Clearly label preview data and prevent Life Command Center writes from the preview UI; the existing server-side preview guard continues to reject all non-safe requests.
