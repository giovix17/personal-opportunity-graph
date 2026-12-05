---
name: postgres-prisma-safety
description: Use for Prisma schema changes, PostgreSQL queries, pgvector, indexes, migrations, Neon, connection pooling, or database performance.
---

# PostgreSQL, Prisma and Neon safety

References: https://github.com/microsoft/postgres-skills and https://github.com/prisma/skills

## Exact project profile
- Prisma ORM 5.x (package constraint `^5.20.0`; build resolved Prisma Client 5.22.0); PostgreSQL; pgvector; Neon managed PostgreSQL.
- Validate recipes against Prisma 5. Do not apply Prisma 6/7/8 APIs or migration assumptions.
- The production database is valuable and may predate the current Prisma migration history.

## Safe workflow
1. Inspect `prisma/schema.prisma`, all migration files, scripts and existing database access patterns.
2. Distinguish local/disposable PostgreSQL from production Neon.
3. Prefer read-only schema inspection and bounded queries.
4. Validate schema/client generation locally.
5. Test migrations against a disposable PostgreSQL instance with the relevant extensions.
6. Review generated SQL for locks, table rewrites, defaults, indexes and rollback implications.
7. Document the production reconciliation plan separately.

## Neon hard stops
- Never run `prisma migrate deploy`, `db push`, reset, seed, destructive SQL or DDL against production as part of routine development.
- Never apply a baseline migration intended for an empty database to an existing Neon database.
- Do not assume `_prisma_migrations` exists or is authoritative.
- Before any production migration: read-only schema inventory, migration-history reconciliation, backup/restore verification, additive migration plan, maintenance/lock assessment and explicit user approval are mandatory.
- Prefer the repository's `migrate-production.yml` workflow in its default `audit_only=true` mode for a read-only preflight. It must use the dedicated read-only role and must not run baseline resolution or migration deployment.
- The migration mode must remain blocked unless backup/PITR is manually attested and the user explicitly confirms both baseline recording and additive DDL. Verify the migration URL and read-only URL identify the same direct Neon database; never print either URL.
- Never treat the workflow's backup boolean as proof that a backup was created or restored; it is a manual attestation only.
- Do not connect a broad-privilege MCP/database tool just to install guidance.

## Query and vector discipline
- Bound result sizes and select only required columns.
- Use parameterized queries.
- Preserve pgvector dimension and embedding-space compatibility; never mix model spaces.
- Keep text search functional when embeddings are absent or providers are unavailable.
- Use `EXPLAIN`/query plans on representative non-production data before index changes.
