---
name: ai-provider-resilience
description: Use when changing AI provider routing, Gemini/OpenAI integrations, free-tier fallbacks, embeddings, quotas, diagnostics, retries or AI settings.
---

# AI provider resilience and cost control

## Cost policy
- No paid APIs, new subscriptions, automatic billing, or hidden usage.
- Use only explicitly configured providers and models; do not infer free-tier eligibility from a model name.
- Provider activation must be deliberate and documented. Never add credentials or environment values to source control.

## Resilient architecture
- Separate extraction, generation, embeddings and indexing into independently recoverable steps.
- Keep deterministic fallback paths for core workflows.
- Apply bounded timeouts, retries with backoff, circuit breakers and concurrency/rate limits.
- Treat 429, 5xx, timeout, malformed output, empty output and authentication failure distinctly.
- Validate structured output with schemas before use; reject unsupported or ungrounded claims.
- Do not repeatedly retry permanent quota/auth/configuration failures.
- Do not call providers for empty or assistant-only archive chunks.

## Diagnostics
- Configuration/status checks should be network-free by default and must not consume quota.
- Live probes require explicit user action and clear disclosure of provider, model and likely quota usage.
- Do not expose tokens, request headers, full prompts containing personal data, or raw provider errors to the UI.
- Track provider/model, latency, error class and bounded usage metadata without logging secrets or unnecessary personal content.

## Embeddings
- Treat vector dimension and model space as a hard compatibility boundary.
- Never mix embeddings from different models/spaces in one similarity search.
- Missing embeddings must not disable text retrieval or archive analysis.
- Make re-embedding explicit, batched and reversible; never overwrite existing vectors blindly.
