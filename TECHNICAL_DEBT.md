# Technical Debt

## Confirmed observations
- The previous dashboard loaded every visible GraphNode and GraphEdge through /api/graph and every Opportunity through /api/opportunities only to display aggregate counts and a node-type chart. This has been replaced on feat/dashboard-summary-performance.
- /api/opportunities GET currently returns the full opportunity collection and performs linked-node enrichment. A paginated workspace contract should be considered separately.
- Task.projectId is a scalar in the inspected Prisma schema without a declared Project relation or referential constraint.
- Opportunity.mvpFeatures, scores and linkedNodeIds are serialized String fields in the inspected schema; assess data shape and compatibility before any normalization.
- Workspace navigation in src/app/page.tsx is local React state, so refresh/deep-link support is limited.
- The repository contains many long-lived feature branches. Consolidation must use commit ancestry and per-file diff review, not branch names or commit counts alone.

## Not yet verified
- Production Neon schema and migration history.
- Live Netlify deploy state and exact deployed commit.
- Full end-to-end coverage and visual regression coverage.
- Complete authorization behavior of every API route.
- Actual production data volume and query plans.

## Constraints
Do not resolve these items through destructive migrations, bulk data rewrites, or unreviewed branch merges.
