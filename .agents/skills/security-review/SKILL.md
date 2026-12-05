---
name: security-review
description: Use when reviewing authentication, authorization, API routes, input validation, secrets, dependencies, data exposure, headers, or security-sensitive changes.
---

# Defensive security review

Reference methodology: https://github.com/cloudflare/security-audit-skill

## Source-first review
- Identify the principal, trust boundary, accepted input, protected resource and concrete impact.
- Trace authorization to the final trusted server-side decision point.
- Review authentication, object-level authorization, validation, serialization, error handling, rate limits, file handling and secret exposure.
- Treat database rows, imported archives, user content and external provider responses as untrusted.
- Prefer the smallest effective fix and a regression test.

## Safe limits
- Review source and local fixtures only unless a separately authorized security test environment exists.
- Do not probe production URLs, live identities, shared infrastructure or external control planes.
- Do not run untrusted repository scripts, builds or test fixtures without an isolated sandbox and explicit execution review.
- Use dummy principals and secrets. Never print environment dumps or credentials.
- Do not classify missing defense-in-depth as a vulnerability without a demonstrated boundary violation.
- Separate confirmed findings from hypotheses requiring deployment/configuration validation.

## Report format
For each finding: affected file/line, lower-trust principal, boundary, concrete impact, evidence, preconditions, severity justified by demonstrated impact, narrow fix and regression test. Label unknown deployment facts as needing validation.
