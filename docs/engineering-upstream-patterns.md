# Upstream repository evaluation

Reviewed on 2026-12-09 for the Personal Opportunity Graph.

## Selected references

- [karim-coder/life-os](https://github.com/karim-coder/life-os) — MIT. Relevant product patterns: connected personal data, an integrated dashboard, explicit reflection/insight surfaces, and a Next.js + Prisma stack. Its current app has a broader life-management scope and different data model, so its modules were not copied wholesale.
- [dave-tedder/brain-bank](https://github.com/dave-tedder/brain-bank) — MIT. Relevant architecture patterns: time-bounded activity synthesis, evidence-linked digests, and a clear separation between observed records and generated interpretation. Its Supabase Edge Functions, Slack workflow, and paid OpenRouter-oriented services do not fit this deployment and cost profile, so they were not introduced.
- [dotstell/dotstell](https://github.com/dotstell/dotstell) — AGPL-3.0. Reviewed for knowledge-graph UX and architecture only. No source code was copied; its copyleft network-service obligations make wholesale reuse inappropriate without a separate licensing decision.
- [cko-md/axis](https://github.com/cko-md/axis) — reviewed as a personal-OS product reference. No code or dependency was imported.

## Adaptation in this repository

The Personal Pattern Engine is an original implementation built around the existing Prisma models: MemoryEvent, DecisionRecord, Project, Task, MemoryFact, Opportunity, and Note. It is deterministic, read-only, time-bounded, and does not add schema migrations, dependencies, external AI calls, or provider credentials.

Every metric carries a sample-size/confidence label and a caveat where the current schema cannot support a temporal or causal claim. In particular, task completion is presented as a current snapshot because the Task model has no completion timestamp.
