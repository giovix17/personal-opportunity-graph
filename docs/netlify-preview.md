# Netlify preview deployment

This repository uses Next.js App Router. Netlify's current Next.js adapter supports App Router and Route Handlers without a manually pinned legacy plugin.

## Build configuration

The root `netlify.toml` defines:

- Build command: `npm run build` (includes `prisma generate`).
- Publish directory: `.next`.
- Node.js: 22.
- Next.js telemetry disabled during builds.

Do not add `@netlify/plugin-nextjs` as a pinned legacy plugin unless a specific compatibility issue requires it. Netlify's managed adapter is the preferred default.

## Required deploy-preview setup

Before enabling a preview that can reach application data:

1. In Netlify, confirm the Git repository is connected and Deploy Previews are enabled.
2. Create a dedicated Neon branch/database for preview use. Do not reuse the production `DATABASE_URL`.
3. Configure the Deploy Preview context with its own `DATABASE_URL` and a unique `APP_SECRET`.
4. Add optional provider API keys only if preview features need them; use restricted/test keys where supported.
5. Apply schema migrations only to the disposable preview database after reviewing the migration set. Never point preview migrations at production.
6. Verify authentication, read/write flows, backup/export, and AI provider calls against preview data before sharing the URL.

Netlify deploy-context environment variables are managed in the Netlify UI. Do not commit credentials or copy production secrets into this repository.

## Current safety boundary

A pull request or branch is not proof that a Netlify deploy exists. A successful GitHub CI run also does not prove that the Netlify adapter, environment variables, database connectivity, or browser flows are working. Record the actual Netlify deploy URL and status before describing a preview as usable.

The Vercel check is not a substitute for the Netlify preview. This repository's preferred development host is Netlify.

## How to open and verify a preview

After the PR branch is built by Netlify, open the pull request and look for the Netlify Deploy Preview URL in its deployment/check summary. Open that URL and verify the core flows using disposable preview data.

If no Netlify Deploy Preview appears, check the site's Git provider connection and confirm Deploy Previews are enabled for the repository. A Vercel check or GitHub Actions green check is not a substitute for a Netlify deploy.

Do not switch the site's production branch to this feature branch merely to make a preview. Use a Deploy Preview or a dedicated non-production branch context.
