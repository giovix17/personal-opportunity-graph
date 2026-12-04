import { createHash, timingSafeEqual } from "node:crypto";

type BackupData = Record<string, unknown>;

function canonicalize(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonicalize(item)]),
    );
  }
  return value;
}

export function canonicalBackupPayload(data: BackupData): string {
  // Hash the same JSON-safe representation that the downloaded backup contains.
  // This normalizes Date, Prisma Decimal-like toJSON values and omitted undefined fields.
  const serialized = JSON.stringify(data);
  if (typeof serialized !== "string") throw new Error("Backup payload is not JSON serializable.");
  const jsonSafe = JSON.parse(serialized) as unknown;
  return JSON.stringify(canonicalize(jsonSafe));
}

export function createBackupIntegrity(data: BackupData) {
  const payload = canonicalBackupPayload(data);
  const checksum = createHash("sha256").update(payload, "utf8").digest("hex");
  const recordCounts = Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? value.length : null]),
  );
  return { algorithm: "SHA-256" as const, checksum, recordCounts };
}

export function verifyBackupIntegrity(
  data: BackupData,
  integrity: { algorithm?: string; checksum?: string } | null | undefined,
): boolean {
  if (integrity?.algorithm !== "SHA-256" || typeof integrity.checksum !== "string" || !/^[a-f0-9]{64}$/i.test(integrity.checksum)) {
    return false;
  }
  const expected = Buffer.from(createBackupIntegrity(data).checksum, "hex");
  const supplied = Buffer.from(integrity.checksum, "hex");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
