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

## Exact source evidence (required)
- Store the exact excerpt from one USER message, not a paraphrase and never a quote stitched across messages.
- Persist source type, source note/conversation ID, source title snapshot, author role, zero-based USER-message index, and the literal evidence excerpt.
- The evidence excerpt must be revalidated against the original source at ingestion time. If it cannot be located in one USER message, do not create a MemoryFact.
- Store a context key only when that context is itself explicitly present in the evidence. A guessed context can hide real contradictions.
- Use category-scoped property keys (for example `profile.location`, `preference.food`, `skill.excel`). The atomic value must be a literal substring of the source excerpt.
- Imported facts start as `PROPOSED`; only an explicit user action can confirm them. Keep first-observed, first-confirmed, last-verified, valid-time, and source-time concepts distinct.

## Retry and provider-cost safety
- Check that the temporal-memory schema is available before starting archive analysis or calling an AI provider.
- Persist structured extraction candidates before graph or memory indexing. A retry must reuse cached candidates and must not spend AI quota again.
- If fact indexing fails, leave the source pending and retry deterministically from the cached candidate payload.
- Do not call providers for empty or assistant-only chunks. Mark them as skipped with an explicit reason, without deleting their source.
- Structured fact creation and evidence validation must work without embeddings or any provider call.

## Historical supersession
- When a user confirms a new fact as replacing an older one, close the older validity interval at the new fact's validFrom boundary, including historical corrections. Do not always use the wall-clock time.
- Reject supersession when the new validity boundary would precede or equal the previous fact's start.
- Keep source-added events for additional evidence even when the canonical fact is deduplicated.

## Backup integrity
- Export all application collections from one repeatable-read snapshot.
- Include a versioned manifest with SHA-256 checksum and per-collection record counts.
- Never claim a backup is restorable until an actual restore test has been completed.
