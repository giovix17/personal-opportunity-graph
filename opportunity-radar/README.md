# Opportunity Radar

Technology opportunity intelligence workspace. This is an isolated app directory inside the Personal Opportunity Graph repository and is deployed as its own Vercel project.

## Current release: 0.1.0

- Responsive dashboard with overview, opportunities, signals, watchlist, and methodology.
- Seeded opportunity dataset from the initial research snapshot dated 11 December 2026.
- Search, category/evidence filters, score sorting, opportunity detail pages.
- Browser-local watchlist (localStorage).
- Explicit distinction between Opportunity Score and Evidence Confidence.
- Source links and clear disclosure that the first dataset is curated, not live-ingested.

## Important limitations

This release is a working frontend prototype. It does not yet include authentication, server-side persistence, scheduled ingestion, automated source crawling, or live competitor/keyword research. Scores are preliminary hypotheses and must not be treated as validated market demand.

## Next milestones

1. Add database-backed sources, signals, opportunities, and watchlist.
2. Build ingestion adapters for RSS/official changelogs, GitHub, Hacker News, and approved public APIs.
3. Add deduplication, source provenance, and evidence extraction.
4. Add competitor mapping and validation workflows.
5. Schedule ingestion and alerts after reliability and source terms are checked.
