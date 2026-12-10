# Architecture — Personal Intelligence System

## Application
- Next.js App Router application.
- src/app/page.tsx hosts the authenticated single-page workspace shell.
- src/components/Sidebar.tsx defines workspace navigation.
- src/components/Overview.tsx renders the mission-control dashboard.
- Secondary workspaces are dynamically imported to defer their client bundles.
- src/proxy.ts guards application and API paths, excluding login and auth endpoints.

## Data
- Prisma Client is exposed through src/lib/db.ts.
- PostgreSQL is the primary persistence layer; Prisma schema enables pgvector and pg_trgm.
- GraphNode and GraphEdge represent the personal knowledge graph.
- MemoryFact, MemoryEvent, MemoryRelation and Contradiction represent evidence-aware personal memory.
- Opportunity, Project, Task, Skill, Note and DecisionRecord support opportunity discovery and execution.

## API conventions
- API routes use NextResponse and Zod where input validation is required.
- User-facing personal APIs are request-time routes and should not be statically cached.
- The graph endpoint returns graph collections for graph exploration; it should not be used by summary-only surfaces.
- GET /api/dashboard/summary returns aggregate counts and grouped node-type counts only. It applies the same rejected/archive-node visibility rules as GET /api/graph.

## AI
- AI provider orchestration is centralized in src/lib/openai.ts.
- Provider errors and unavailable free tiers must remain explicit; deterministic and text-search paths should continue to work without embeddings.
- AI-generated personal information remains a hypothesis until reviewed by the user.

## Hosting
- Netlify is the authorized preview/development environment according to AGENTS.md.
- Vercel is retained but not authorized as the development source of truth.
- Do not infer a deploy from a GitHub commit or PR status; verify the exact deployment commit independently.
