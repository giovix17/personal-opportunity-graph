# Personal Opportunity Graph — Product architecture roadmap

## Product direction

Evolve the current collection of modules into a coherent Personal Intelligence System: a reliable loop that captures real signals, builds an evidence-backed model of the person, discovers meaningful opportunities, turns selected opportunities into executable projects, and learns from actual progress.

The product should optimize for useful decisions and completed work, not for the number of dashboards, AI-generated suggestions, or graph nodes.

## Product principles

1. **User truth before AI inference.** Explicitly stated facts, verified evidence, and AI hypotheses must remain distinguishable in storage and in every screen.
2. **One source of truth.** The same project, task, skill, goal, or opportunity must not become separate disconnected copies in different modules.
3. **Every insight must be actionable.** Suggestions should explain their evidence, uncertainty, expected value, and a concrete next step.
4. **Human approval for identity-level conclusions.** AI may propose relationships or profile updates, but must not silently convert assumptions into facts.
5. **Low-friction capture.** Saving a thought should be faster than organizing it.
6. **Execution is the outcome.** Ideas should move through validation, selection, project planning, milestones, tasks, review, and measurable outcomes.
7. **Privacy and cost are product requirements.** No secret exposure, no paid API fallback, no surprise production data changes, and no unnecessary AI calls.
8. **Progressive complexity.** The default workspace should show the next useful action; advanced analysis remains available without overwhelming everyday use.

## Target information architecture

### 1. Home — Personal command center
- Daily focus and one recommended next action with its rationale.
- Active goals and projects, blockers, overdue work, and recent progress.
- A compact personal intelligence summary with data-quality/confidence indicators.
- Weekly review and deliberate resurfacing of useful past knowledge.

### 2. Profile — Who I am and what I know
- Interests, curiosity, knowledge, skills, values, constraints, and experience.
- Provenance for each profile statement: user-declared, verified, imported, or AI hypothesis.
- Confidence, source, last-confirmed date, and user correction workflow.
- Explicit separation of stable profile facts from temporary context.

### 3. Knowledge — What I have learned
- Unified capture for notes, links, documents, and imported archives.
- Search, semantic retrieval, topic clusters, and relationships.
- Source traceability and duplicate detection.
- Archive material is searchable but must not distort current profile signals unless the user explicitly promotes it.

### 4. Discovery — What I could do
- Opportunity hypotheses derived from intersections among skills, interests, problems, market signals, and constraints.
- Evidence cards: user signal, external evidence, assumptions, confidence, and unknowns.
- Validation experiments before commitment.
- Ranking based on fit, value, feasibility, learning, and cost—not opaque AI scores.

### 5. Execution — What I am doing
- Goals connected to projects, projects connected to milestones, and milestones to tasks.
- Priority, due date, estimated effort, status, dependencies, and completion evidence.
- A realistic weekly plan based on available time and current commitments.
- AI may draft a plan; user edits and approves it before it changes the execution system.

### 6. Growth — How I improve
- Skill baselines and target levels with evidence.
- Learning paths tied to active goals and projects.
- Practice sessions and demonstrable outputs, not only passive course completion.
- Periodic reassessment and recommendations based on observed progress.

### 7. Review — What is changing
- Weekly reflection on outcomes, energy, attention, and obstacles.
- What worked, what did not, what changed, and what to do next.
- Historical snapshots and trend comparisons with no fabricated metrics.

## Core domain model (target)

- ProfileFact: a claim about the user, its provenance, confidence, source, and review state.
- KnowledgeItem: a source-backed note, document, link, or imported conversation.
- Goal: a desired outcome, success measure, target date, and status.
- Skill: current level, target level, evidence, and linked learning path.
- Opportunity: a hypothesis with problem, audience, evidence, assumptions, and validation.
- Project: a selected initiative linked to one or more goals/opportunities.
- Milestone: a measurable checkpoint within a project.
- Task: an executable action with priority, estimate, due date, dependencies, and status.
- Experiment: a test that reduces uncertainty around an opportunity or project decision.
- Review: a dated record of decisions, outcomes, and lessons.

Relationships should be explicit and queryable. Avoid encoding structured state as arbitrary JSON strings when a stable relational model is justified.

## Delivery sequence

### Phase A — Trust and foundation
- Preserve the verified production database and establish a PostgreSQL migration baseline.
- Add integration tests for critical CRUD and AI boundaries.
- Enforce data validation and referential integrity in APIs.
- Centralize provenance/confidence semantics and make them visible.
- Add observability that distinguishes provider quota, authentication, validation, and app errors.

### Phase B — Unified execution model
- Introduce Goals and Milestones with a reviewed PostgreSQL migration.
- Connect goals → projects → milestones → tasks.
- Add task priority, estimate, due date, and blocker/dependency support.
- Build a single execution view and reliable weekly planning.

### Phase C — Evidence-backed intelligence
- Introduce a structured profile fact/provenance layer.
- Add evidence-backed opportunity cards and validation experiments.
- Add feedback loops: accepted/rejected suggestions should improve future ranking.
- Track model uncertainty and never present inference as established fact.

### Phase D — Product experience
- Simplify navigation around Home, Profile, Knowledge, Discovery, Execution, Growth, Review.
- Progressive disclosure and a responsive command center.
- Contextual quick capture and global search.
- Accessibility, keyboard navigation, empty states, and recovery from failed actions.

### Phase E — Learning and automation
- Personalized learning paths linked to measurable goals.
- Scheduled reviews and opt-in reminders.
- User-controlled automations with transparent triggers and easy disablement.

## Non-negotiable release gates

- Every schema change is generated and tested on disposable PostgreSQL + pgvector.
- Production migration adoption requires exact schema comparison, backup, rollback plan, and a separately reviewed deployment step.
- CI must run type checking, build, database integration tests, and critical API tests.
- No production data is deleted or overwritten by automated AI workflows.
- No AI-generated profile fact or graph edge becomes trusted without user confirmation.
- No paid API fallback or automatic paid upgrade.
