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
