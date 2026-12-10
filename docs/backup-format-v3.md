# Backup format v3

The export endpoint returns a JSON document with:

- `format`: stable product identifier.
- `version: 3`: current export format.
- `exportedAt`: UTC timestamp.
- `schema`: product schema family.
- `completeness.includedModels`: models actually read and included.
- `completeness.omittedOptionalModels`: additive-schema models whose tables do not exist on the connected database.
- `data`: exported application records.
- `integrity`: SHA-256 digest of the canonical JSON payload, excluding the integrity object itself.

## Integrity verification

1. Parse the downloaded JSON.
2. Remove the top-level `integrity` property.
3. Canonicalize recursively: preserve array order; sort object keys lexicographically; JSON-encode keys and primitive values; join object members with commas and no extra whitespace.
4. Compute SHA-256 over the UTF-8 bytes of that canonical JSON string.
5. Compare the lowercase hexadecimal digest with `integrity.digest`.

The export omits vector embeddings because they are derived data and can be regenerated. It does not export `AuthRateLimit`, which is operational security metadata rather than user content.

## Partial-schema safety

Temporal-memory and privacy models are queried independently. Only Prisma's explicit missing-table error (P2021) is treated as an unavailable optional model. The export declares those omissions in the manifest. Permission failures, connection errors, timeouts, and all other database failures fail the export; they never produce a misleading success response.

This format change is additive and read-only. It does not run migrations, alter database records, or provide an import/restore operation.
