# Netlify preview deployment

This repository uses Next.js App Router. Netlify's current Next.js adapter supports App Router and Route Handlers without a manually pinned legacy plugin.

## Build configuration

The root `netlify.toml` defines:

- Build command: `npm run build` (includes `prisma generate`).
- Publish directory: `.next`.
- Node.js: 22.
- Next.js telemetry disabled during builds.

Do not add `@netlify/plugin-nextjs` as a pinned legacy plugin unless a specific compatibility issue requires it. Netlify's managed adapter is the preferred default.

## Single-Neon-database operating mode

A second Neon database is not required for ordinary development. Deploy Previews and branch deploys are protected by an application-level read-only guard:

- Netlify's build-time `CONTEXT` value is embedded by `next.config.js` as the non-secret `PIS_DEPLOY_CONTEXT` label.
- In `deploy-preview` and `branch-deploy` contexts, the proxy allows authenticated browsing but rejects non-safe HTTP methods with `405`.
- The login endpoint remains available. Its existing rate limiter records only the minimal HMAC-hashed authentication-attempt metadata in PostgreSQL; it does not change workspace content.
- Application write endpoints and server actions using non-safe HTTP methods are disabled in these preview contexts.
- Production deploys are not placed in read-only mode by this guard.

This permits a preview to use the existing `DATABASE_URL` without allowing ordinary workspace mutations. It is not a substitute for a separate database when testing migrations or write flows.

## Database and migration rules

1. Never run `prisma migrate deploy`, reset, seed, import, or destructive scripts from a Deploy Preview or branch deploy.
2. Do not run schema migrations against the only Neon database as part of feature development.
3. CI validates migrations against a disposable PostgreSQL service; this does not prove that the live Neon migration history is compatible.
4. Before a production migration, review the exact migration SQL, confirm a current verified backup, and obtain explicit approval.
5. Read-only preview pages can still fail if the live schema lacks tables or columns expected by a newer branch. Treat such failures as compatibility findings, not as a reason to migrate automatically.

## External services and privacy

- Avoid triggering AI or external-provider workflows in previews unless the existing privacy consent is enabled and the data-sharing implications are understood.
- Do not add production API keys to public or untrusted preview contexts.
- Protect Deploy Previews with Netlify access controls when the site contains personal workspace information.

Netlify deploy-context environment variables are managed in the Netlify UI. Do not commit credentials to this repository.

## Verification boundary

A pull request or branch is not proof that a Netlify deploy exists. A successful GitHub CI run also does not prove that the Netlify adapter, database connectivity, or browser flows are working. Record the actual Netlify deploy URL and status before describing a preview as usable.

The Vercel check is not a substitute for the Netlify preview. Netlify remains the preferred development host.

After Netlify builds a branch, open the pull request and look for the Deploy Preview URL in its deployment/check summary. Verify login and read-only browsing. Confirm that a mutation request returns `405` before sharing the preview.

Do not switch the site's production branch to a feature branch merely to make a preview. Do not use a preview to test write flows against the only Neon database.


## Life Command Center preview behavior

In Netlify `deploy-preview` and `branch-deploy` contexts, `/api/life/command-center` returns a synthetic demonstration fixture before querying Prisma/Neon. The fixture is labeled in the UI as demo data and `readOnly: true`; the client does not send mutations. The existing server-side proxy guard independently rejects non-safe HTTP methods with `405`.

This is intentionally limited to the Life Command Center endpoint. Other authenticated application areas continue to follow the existing preview access and read-only policies. A preview is not a migration test and must never be used to write to the single production Neon database.


## Preview interattiva locale
Nelle Deploy Preview Netlify, il Centro di comando usa fixture sintetiche e consente di simulare localmente la creazione e l'aggiornamento di attività, obiettivi, routine, impegni e piano giornaliero. Le modifiche vivono soltanto nello stato della pagina e si azzerano ricaricando la preview; non vengono inviate a Neon.
La chat riconosce l'host Deploy Preview e usa risposte dimostrative locali: non legge la cronologia chat personale, non invia richieste AI e non persiste messaggi. Le protezioni server-side read-only restano attive senza eccezioni.
