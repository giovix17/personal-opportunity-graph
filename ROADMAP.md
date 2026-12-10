# Roadmap — Personal Intelligence System

## P0 — Reliability and clarity
- Keep the dashboard fast by using aggregate endpoints rather than full collections.
- Complete CI validation for feat/dashboard-summary-performance.
- Review PR #70/#88/#89 dependency graph and consolidate without losing capabilities.
- Verify the Netlify preview commit and runtime independently.
- Audit authentication and authorization on every sensitive API route.

## P1 — Workspace UX
- Review each workspace for hierarchy, density, empty/error/loading states and duplicate capabilities.
- Replace local-only workspace navigation with URL-addressable routes without breaking existing shortcuts.
- Add keyboard and mobile navigation regression coverage.
- Keep specialist analysis behind progressive disclosure.

## P2 — Data and intelligence
- Audit Task/Project referential integrity and Opportunity serialized fields before any schema change.
- Add evidence/source/confidence presentation consistently to generated insights.
- Validate temporal-memory behavior against the actual production schema before any migration.

## P3 — Quality and operations
- Add Playwright end-to-end coverage for core user journeys.
- Add visual regression coverage at desktop and mobile breakpoints.
- Document and test database backup/restore procedures.
- Add deployment health checks and an explicit rollback runbook.
