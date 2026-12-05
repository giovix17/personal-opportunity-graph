export type ArchiveSearchHit = {
  id: string;
  title: string;
  content: string;
  score: number;
};

export type RankedArchiveHit = ArchiveSearchHit & {
  method: "semantica" | "testuale" | "ibrida";
};

/** Merge lexical and semantic archive matches without duplicate source excerpts. */
export function mergeArchiveSearchHits(
  semanticHits: ArchiveSearchHit[],
  lexicalHits: ArchiveSearchHit[],
  limit = 7,
): RankedArchiveHit[] {
  const merged = new Map<string, RankedArchiveHit>();

  for (const hit of semanticHits) {
    if (!hit.id || merged.has(hit.id)) continue;
    merged.set(hit.id, { ...hit, method: "semantica" });
  }

  for (const hit of lexicalHits) {
    if (!hit.id) continue;
    const existing = merged.get(hit.id);
    if (existing) {
      existing.method = "ibrida";
    } else {
      merged.set(hit.id, { ...hit, method: "testuale" });
    }
  }

  return [...merged.values()].slice(0, Math.max(0, limit));
}

export function formatArchiveContext(hits: RankedArchiveHit[]) {
  if (!hits.length) return "Nessuna conversazione dell'archivio recuperata.";
  return hits.map((hit, index) =>
    `[Fonte ${index + 1} · ${hit.title} · recupero ${hit.method} · pertinenza ${Number(hit.score).toFixed(2)}]\n${hit.content.slice(0, 1800)}`
  ).join("\n\n");
}
