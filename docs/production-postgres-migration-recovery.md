# Production PostgreSQL migration recovery

## Current verified state

The production Neon database was inspected on 2026-12-03 by the manually triggered
`Read-only production database inspection` workflow (run #3). The inspection
used the dedicated `pog_inspector` role inside `BEGIN READ ONLY` / `ROLLBACK`.
It did not read application row contents or modify the database.

Verified metadata:

- Database: `neondb`
- PostgreSQL: 18.7
- Extensions: `plpgsql` 1.0 and `vector` 0.8.7
- Application tables: `GraphEdge`, `GraphNode`, `Idea`, `Message`, `Note`,
  `Opportunity`, `Project`, `Skill`, `Snapshot`, `Task`, `ThesisSection`
- The `Note.embedding` column is backed by pgvector.
- `public._prisma_migrations` is absent.
- The inspected schema has primary keys and unique indexes. Foreign keys currently
  exist for `GraphEdge.sourceId` and `GraphEdge.targetId`; do not infer other
  relations from application naming alone.

The repository's current Prisma datasource is PostgreSQL with the `vector`
extension, while `prisma/migrations/migration_lock.toml` currently identifies
SQLite and the checked-in historical migration SQL is SQLite-specific. This
migration history is not safe to deploy to production as-is.

## Safety rules

1. **Never run `prisma migrate deploy`, `prisma migrate reset`, `prisma db push`,
   or ad-hoc DDL against production as part of routine CI or deployment.**
2. Do not edit or delete historical migration files merely to make the provider
   label match. Preserve Git history and establish a reviewed PostgreSQL baseline.
3. Do not create `_prisma_migrations` manually or mark migrations applied until
   the generated baseline has been compared with the live schema.
4. Keep production inspection read-only and use the dedicated read-only role.
5. All schema experiments must run against a disposable PostgreSQL + pgvector
   database, never the Neon production URL.

## Recovery plan

1. Freeze production schema changes while the baseline is prepared.
2. Generate a PostgreSQL baseline from the exact committed `prisma/schema.prisma`
   using the repository-pinned Prisma CLI:
   `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`.
3. Apply that generated SQL only to a disposable PostgreSQL instance with the
   same pgvector extension version. Confirm the schema can be created from empty.
4. Compare the generated baseline against the read-only production metadata:
   tables, columns, types, nullability, defaults, primary keys, unique indexes,
   foreign keys, and extension requirements. Resolve every difference explicitly.
5. Review the baseline SQL for destructive statements, unsupported extension
   operations, and any assumptions about existing data.
6. Only after a reviewed, documented match exists, prepare a separate, manually
   approved production adoption plan. Adoption must not replay table-creation SQL
   over existing tables. The exact Prisma baseline/adoption procedure must be
   tested on a disposable clone before any production metadata write.
7. Add a CI guard so a PostgreSQL migration lock and migration SQL cannot regress
   to SQLite. Validate migrations independently from the schema-push smoke test.
8. Keep backups and a rollback plan for any future production DDL.

## What this document does not authorize

This document is not permission to change production schema, create migration
history, backfill data, or deploy a migration. It records the verified state and
the safe sequence required before those operations can be considered.
