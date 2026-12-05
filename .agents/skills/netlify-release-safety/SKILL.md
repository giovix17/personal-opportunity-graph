---
description: Use when preparing, verifying, troubleshooting, or documenting releases and deployments for this repository.
description: Use when preparing, verifying, troubleshooting, or documenting releases and deployments for this repository.
---

# Deployment release safety

## Environment hierarchy
- GitHub `main`: source code of truth.
- Netlify Deploy Preview: the only authorized development and preview environment until the user explicitly reauthorizes Vercel.
- Do not manually deploy to Vercel, alter its settings, or treat its automatic bot previews as the development source of truth.
- Verify the exact Netlify preview commit independently; never infer it from Vercel metadata.

## Release process
1. Verify current `main` SHA and all relevant open/stacked PRs.
2. Check CI, tests, build, typecheck and Prisma validation appropriate to the change.
3. Inspect the exact diff and ensure no secrets, local artifacts or unexpected dependencies are included.
4. Determine whether the change alters schema, environment variables, auth, routing or external services.
5. For database-related releases, stop until the Neon migration safety requirements are satisfied.
6. Confirm the Vercel project, production branch, build settings and exact live commit independently.
7. Deploy only when the user explicitly requested deployment and all gates pass.
8. After release, verify the exact Vercel production deployment and a minimal safe application flow; do not infer success from a successful GitHub merge.
9. If Netlify also auto-deploys from `main`, treat it as a separate deployment and verify its state independently.

## Guardrails
- Do not manually trigger a production deployment solely for documentation/skill installation; account for the repository's existing Git-based auto-deploy behavior when merging.
- Do not change Netlify/Vercel settings, environment variables, domains, secrets or quotas during a code-only task.
- Never remove or disconnect Netlify as part of switching the primary workflow to Vercel.
- Never claim Netlify production is updated when only a Vercel deployment was verified.
- Report platform-specific unknowns explicitly.
