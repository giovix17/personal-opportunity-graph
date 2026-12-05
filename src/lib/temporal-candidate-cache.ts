export type TemporalCandidate = {
  category: string;
  statement: string;
  property_key?: string | null;
  value?: string | null;
  context?: string | null;
  confidence?: string | null;
  evidence: string;
  sourceMessageIndex: number;
};

export const TEMPORAL_CANDIDATES_MARKER = "<!-- POG_TEMPORAL_CANDIDATES_V1:";

export function parseCachedTemporalCandidates(content: string): TemporalCandidate[] | null {
  const start = content.indexOf(TEMPORAL_CANDIDATES_MARKER);
  if (start < 0) return null;
  const jsonStart = start + TEMPORAL_CANDIDATES_MARKER.length;
  const end = content.indexOf(" -->", jsonStart);
  if (end < 0) return null;
  try {
    const parsed = JSON.parse(content.slice(jsonStart, end));
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is TemporalCandidate =>
      Boolean(item) && typeof item === "object"
      && typeof item.category === "string"
      && typeof item.statement === "string"
      && typeof item.evidence === "string"
      && Number.isInteger(item.sourceMessageIndex)
    );
  } catch {
    return null;
  }
}

export function serializeTemporalCandidates(insights: TemporalCandidate[]) {
  const payload = insights.map(item => ({
    category: item.category,
    statement: item.statement,
    ...(item.property_key ? { property_key: item.property_key } : {}),
    ...(item.value ? { value: item.value } : {}),
    ...(item.context ? { context: item.context } : {}),
    ...(item.confidence ? { confidence: item.confidence } : {}),
    evidence: item.evidence,
    sourceMessageIndex: item.sourceMessageIndex,
  }));
  // Avoid terminating the HTML comment if an evidence quote contains a double hyphen.
  return TEMPORAL_CANDIDATES_MARKER + JSON.stringify(payload).replace(/--/g, "\\u002d\\u002d") + " -->";
}
