export type FactLike = {
  subjectKey: string;
  propertyKey: string;
  value: string;
  contextKey?: string | null;
  validFrom?: Date | string | null;
  validTo?: Date | string | null;
};

export type FreshnessInput = {
  status: string;
  lastVerifiedAt?: Date | string | null;
};

function normalized(value: string | null | undefined) {
  return (value || "").normalize("NFKC").trim().toLocaleLowerCase("it-IT").replace(/\s+/g, " ");
}

/** Stable normalization for exact-value deduplication; it deliberately avoids semantic guessing. */
export function normalizeFactValue(value: string) {
  return normalized(value);
}

function timestamp(value?: Date | string | null, fallback = Number.NEGATIVE_INFINITY) {
  if (value == null) return fallback;
  const parsed = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function validityIntervalsOverlap(a: FactLike, b: FactLike) {
  const aStart = timestamp(a.validFrom);
  const bStart = timestamp(b.validFrom);
  const aEnd = timestamp(a.validTo, Number.POSITIVE_INFINITY);
  const bEnd = timestamp(b.validTo, Number.POSITIVE_INFINITY);
  return Math.max(aStart, bStart) < Math.min(aEnd, bEnd);
}

/** Compare facts only when subject, property and context match. Unknown dates remain potentially overlapping. */
export function detectPropertyContradiction(a: FactLike, b: FactLike) {
  const sameProperty =
    normalized(a.subjectKey) === normalized(b.subjectKey) &&
    normalized(a.propertyKey) === normalized(b.propertyKey) &&
    normalized(a.contextKey) === normalized(b.contextKey);
  if (!sameProperty || normalized(a.value) === normalized(b.value)) return false;
  return validityIntervalsOverlap(a, b);
}

export function getFactFreshness(
  fact: FreshnessInput,
  now = new Date(),
  staleAfterDays = 180,
) {
  if (fact.status !== "CONFIRMED") return { state: "unconfirmed" as const, ageDays: null };
  if (!fact.lastVerifiedAt) return { state: "unverified" as const, ageDays: null };
  const verifiedAt = new Date(fact.lastVerifiedAt);
  if (!Number.isFinite(verifiedAt.getTime())) return { state: "unverified" as const, ageDays: null };
  const ageDays = Math.max(0, Math.floor((now.getTime() - verifiedAt.getTime()) / 86400000));
  return {
    state: ageDays >= Math.max(1, staleAfterDays) ? "stale" as const : "current" as const,
    ageDays,
  };
}

export function confirmedFactPatch(now: Date, validFrom?: Date | null, firstConfirmedAt?: Date | null) {
  return {
    status: "CONFIRMED",
    confirmedAt: firstConfirmedAt ?? now,
    lastVerifiedAt: now,
    // This is the start of the newly confirmed validity window, not a guessed historical origin.
    validFrom: validFrom ?? now,
  };
}

export function supersededFactPatch(now: Date, supersededById: string) {
  return {
    validTo: now,
    supersededById,
    status: "SUPERSEDED",
  };
}
