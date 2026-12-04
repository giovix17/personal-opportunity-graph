export type TemporalMemoryMeta = {
  confirmedAt?: string;
  lastReviewedAt?: string;
  reviewCount?: number;
};

const MARKER = "MEMORY_TEMPORAL_V1:";

export function readTemporalMemory(description: string | null): TemporalMemoryMeta {
  if (!description) return {};
  const line = description.split("\n").find(value => value.startsWith(MARKER));
  if (!line) return {};
  try {
    const value = JSON.parse(line.slice(MARKER.length));
    return {
      confirmedAt: typeof value.confirmedAt === "string" ? value.confirmedAt : undefined,
      lastReviewedAt: typeof value.lastReviewedAt === "string" ? value.lastReviewedAt : undefined,
      reviewCount: Number.isFinite(value.reviewCount) ? value.reviewCount : undefined,
    };
  } catch {
    return {};
  }
}

export function writeTemporalMemory(description: string | null, update: Partial<TemporalMemoryMeta>, maxLength = 2000) {
  const previous = readTemporalMemory(description);
  const next = { ...previous, ...update };
  const clean = (description || "").split("\n").filter(line => !line.startsWith(MARKER)).join("\n").trim();
  const marker = MARKER + JSON.stringify(next);
  const availableText = Math.max(0, maxLength - marker.length - 1);
  return clean ? [clean.slice(0, availableText), marker].filter(Boolean).join("\n") : marker.slice(0, maxLength);
}

export function getMemoryFreshness(createdAt: Date, meta: TemporalMemoryMeta, now = new Date()) {
  const reference = meta.lastReviewedAt || meta.confirmedAt || createdAt.toISOString();
  const referenceDate = new Date(reference);
  const ageDays = Number.isFinite(referenceDate.getTime())
    ? Math.max(0, Math.floor((now.getTime() - referenceDate.getTime()) / 86400000))
    : Math.max(0, Math.floor((now.getTime() - createdAt.getTime()) / 86400000));
  return {
    ageDays,
    freshness: ageDays >= 180 ? "stale" as const : ageDays >= 90 ? "aging" as const : "current" as const,
    lastReviewedAt: meta.lastReviewedAt || meta.confirmedAt || null,
    reviewCount: meta.reviewCount || 0,
  };
}
