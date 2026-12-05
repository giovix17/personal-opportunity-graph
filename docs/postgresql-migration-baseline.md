# PostgreSQL migration baseline and production safety

## What this change does
- Replaces historical SQLite-shaped migration scripts with one PostgreSQL baseline generated from the current Prisma data model.
- Aligns migration_lock.toml with the PostgreSQL datasource.
- Adds a disposable-PostgreSQL CI step that runs prisma migrate deploy.

## Production is deliberately not migrated by this PR
The production database may already contain tables created by prisma db push, while a previous read-only inspection reported an empty or absent Prisma migration history. A clean baseline creates tables and therefore must **not** be executed against a populated database.

Before any production migration:
1. Take and verify a Neon backup/restore point.
2. Use the read-only inspector to export the exact table, column, index, constraint and extension inventory.
3. Compare it with the Prisma model and this baseline; include vector(1536) and all models.
4. Confirm the current _prisma_migrations state. Do not infer it from old inspection output.
5. If the schema is an exact match, baseline the existing database by marking the baseline migration as applied using a controlled, documented procedure. Do not run its SQL against existing tables.
6. If it differs, prepare a separate additive reconciliation migration and test it against a disposable clone before scheduling any production change.

No production data, schema, credentials or Neon settings are changed by this PR.

## Controlled production sequence (not executed)

The manual workflow now defaults to `audit_only=true`. This mode uses only the read-only connection, verifies that the inspector role lacks write privileges, checks migration history and reviews the proposed schema diff. It does not create `_prisma_migrations`, mark a baseline, or apply DDL. The migration mode requires all three explicit confirmation inputs and a manual backup/PITR attestation.
The live schema has been compared with the current Prisma model through a read-only connection. The comparison found no destructive drift; the proposed temporal and decision models are additive. This is a preflight result, not authorization to write to production.

Only after an explicit user approval and a verified backup:
1. Use a dedicated direct PostgreSQL migration connection with the privileges required for the `pg_trgm` extension. Do not reuse the read-only inspector URL.
2. Run `prisma migrate resolve --applied 20261204123000_postgresql_baseline` to record the already-existing schema as the baseline. This records migration history; it must not execute the baseline SQL.
3. Review the command output and confirm the baseline row exists in `_prisma_migrations`.
4. Run `prisma migrate deploy` to apply only the additive temporal-memory and decision-intelligence migrations.
5. Verify the final schema using `prisma migrate diff --from-url "$DATABASE_URL_READONLY" --to-schema-datamodel prisma/schema.prisma --exit-code` and inspect the migration history.
6. Stop on any unexpected diff, missing extension privilege, or failed migration. Do not automatically reset, push, roll back, or delete data.

Never use `prisma db push` as a production migration substitute. A read-only schema comparison does not itself authorize the write sequence above.
