# Project agent skills

These are repository-local, project-specific agent instructions. They do not add application dependencies, execute code, connect to services, or change deployment configuration.

## Installed skills

| Skill | Use it for |
|---|---|
| `react-next-performance` | React 18 / Next 14 performance and safe component refactors |
| `product-ux-quality` | Compact, accessible Personal OS product and interface design |
| `systematic-debugging` | Root-cause-first debugging |
| `testing-verification` | Regression tests and evidence-based completion checks |
| `postgres-prisma-safety` | PostgreSQL, pgvector, Prisma 5 and Neon-safe schema work |
| `temporal-memory-provenance` | User evidence, temporal facts, contradictions and archive integrity |
| `knowledge-graph-opportunity` | Graph semantics and evidence-grounded opportunity discovery |
| `ai-provider-resilience` | Free-tier provider routing, quota resilience and deterministic fallback |
| `security-review` | Defensive source-first security review |
| `deployment-release-safety` | Vercel-primary release discipline with Netlify retained as secondary |

## Upstream references

The skills incorporate project-specific guardrails and point to upstream material for further reading. They are not byte-for-byte copies of upstream repositories.

- Vercel Agent Skills: https://github.com/vercel-labs/agent-skills
- Anthropic Skills: https://github.com/anthropics/skills
- Microsoft PostgreSQL Skills: https://github.com/microsoft/postgres-skills
- Prisma Skills: https://github.com/prisma/skills
- Cloudflare Security Audit Skill: https://github.com/cloudflare/security-audit-skill
- Superpowers: https://github.com/obra/superpowers
- UI/UX Pro Max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill

## Current deployment policy

Vercel is the current primary production and working environment following the user's latest direction. Netlify remains connected as a secondary/alternative deployment and must not be deleted. Verify both independently; a successful Vercel release does not prove Netlify has updated.

## Compatibility policy

The installed application is currently Next.js 14 / React 18 / Tailwind 3 / Prisma 5. Treat upstream guidance as advisory and version-check every API. Do not copy React 19-only patterns, Next.js 15/16 APIs, Tailwind 4 syntax, or Prisma 6/7/8 instructions into this codebase.

The Microsoft PostgreSQL MCP server is intentionally not installed or configured: it can connect to a live database with the configured role's permissions. These repository skills provide guidance only. Do not add a database connector or credentials as part of skill setup.

The upstream Anthropic webapp-testing skill was not vendored because a current third-party security listing flagged it for additional review and it contains executable helper code. Use the repository's existing test setup and add Playwright only through a separately reviewed decision.
