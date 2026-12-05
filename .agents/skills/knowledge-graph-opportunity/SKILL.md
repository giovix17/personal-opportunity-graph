---
name: knowledge-graph-opportunity
description: Use when changing graph nodes/edges, ontology, graph visualization, opportunity discovery, skill links, or recommendation logic.
---

# Knowledge graph and opportunity intelligence

## Semantics
- Keep node types and relationship types explicit and documented.
- Separate declared, verified, inferred, rejected and pending signals.
- An edge is not trustworthy merely because two labels are similar.
- Preserve source node IDs, evidence, rationale, confidence and approval state.
- Avoid automatic semantic merges of distinct people, projects, goals, skills or events.

## Opportunity generation
- Derive candidates from compatible, current and trusted signals only.
- Explain the exact evidence pair/path, relationship approval, confidence and missing information.
- Treat candidate opportunities as hypotheses/experiments, not established demand or guaranteed outcomes.
- Do not persist a candidate until the user explicitly chooses to save it.
- Recompute eligibility server-side at save time; reject stale or duplicate candidates.
- Keep deterministic read-only discovery possible without an AI provider.

## Graph integrity
- Bound traversal depth and result count.
- Detect orphaned, isolated, duplicate and contradictory records without silently repairing or deleting them.
- Use stable IDs and idempotent writes.
- Test cycles, duplicate edges, stale candidates, rejected nodes, unapproved edges, missing evidence and empty graphs.

## UX
Show why a connection exists and let the user inspect the underlying evidence. Never turn a graph visualization into a decorative score or a claim about the user's identity.
