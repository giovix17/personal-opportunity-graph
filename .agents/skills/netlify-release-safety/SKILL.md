---
name: netlify-release-safety
description: Use when preparing, verifying, troubleshooting, or documenting releases and deployments for this repository.
---

# Release safety

## Environment hierarchy
- GitHub `main`: source code of truth.
- Netlify: primary production deployment.
- Vercel: secondary distribution/preview only.
- Never use Vercel's deployment status or commit as evidence of what Netlify currently serves.

## Release process
1. Verify current `main` SHA and all relevant open/stacked PRs.
2. Check CI, tests, build, typecheck and Prisma validation appropriate to the change.
3. Inspect the exact diff and ensure no secrets, local artifacts or unexpected dependencies are included.
4. Determine whether the change alters schema, environment variables, auth, routing or external services.
5. For database-related releases, stop until the Neon migration safety requirements are satisfied.
6. Confirm the Netlify site, production branch, build settings and exact live commit independently.
7. Deploy only when the user explicitly requested deployment and all gates pass.
8. After release, verify the exact Netlify deployment and a minimal safe application flow; do not infer success from a successful GitHub merge.

## Guardrails
- Documentation/skill installation does not justify a production deployment.
- Do not change Netlify/Vercel settings, environment variables, domains, secrets or quotas during a code-only task.
- Never claim production is updated when only a PR or Vercel deployment was verified.
- Report platform-specific unknowns explicitly.
