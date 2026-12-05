---
name: temporal-memory-provenance
description: Use when importing conversation archives, extracting personal facts, changing memory schemas, handling contradictions, temporal facts, confidence, or source attribution.
---

# Temporal memory and provenance

## Evidence contract
Every personal fact must retain, where available:
- Original user-authored evidence and exact source reference.
- Author/role, observedAt, confirmedAt, lastVerifiedAt.
- validFrom and nullable validTo.
- sourceType, sourceId, confidence and review/confirmation state.
- Revision/supersession history; never silently overwrite prior meaning.

## Attribution rules
- Only explicitly identified USER-authored messages can establish user facts.
- Assistant text, summaries, suggestions, questions, hypotheticals and generated plans are not user declarations.
- Studying a topic does not establish professional skill. Asking about a topic does not establish preference or passion. Considering an idea does not make it an active project.
- A single mention is weak evidence for a stable preference or interest.
- Preserve uncertainty; do not fill missing dates or sources with guesses.

## Temporal and contradiction behavior
- Distinguish observed from confirmed.
- Reconfirmation should not rewrite original validFrom or first confirmedAt.
- A new contradictory statement should create a reviewable contradiction or new fact version, not destructive replacement.
- Expiration and staleness should be explicit; absence of recent mention is not proof that a fact is false.
- Deduplicate conservatively. Similar wording is not proof of identical facts.

## Import safety
- Imports must be idempotent.
- Preserve source payloads and provenance.
- Separate extraction from embeddings/indexing; embedding failure must not block source extraction.
- Never reprocess assistant-generated content as user evidence.
- No automatic confirmation, merging or deletion.

## Quality bar
Every surfaced fact should explain its source, confidence, evidence excerpt, category rationale and what remains uncertain. Add tests for false attribution, duplicates, contradictions, temporal boundaries and empty USER content.
