import { db } from "@/lib/db";

type EvidenceSignal = { id: string; label: string; type: string };
type CandidateWithEvidence<T> = T & { evidence: EvidenceSignal[] };
type SourceNode = { id: string; source: string | null; description: string | null };

function readSourceLineage(description: string | null) {
  const evidence = description?.split("\n").find(line => /evidenza user:/i.test(line))
    ?.replace(/^.*?evidenza user:\s*/i, "").trim() || null;
  const indexMatch = description?.match(/indice messaggio user:\s*(\d+)/i);
  return {
    sourceMessageIndex: indexMatch ? Number(indexMatch[1]) : null,
    evidenceExcerpt: evidence ? (evidence.length > 320 ? evidence.slice(0, 319).trimEnd() + "…" : evidence) : null,
  };
}

/**
 * Adds minimal, source-verifiable context to opportunity evidence.
 * Archive note content is never selected or returned; only note IDs and titles
 * are resolved, while the excerpt/index come from the already-selected graph node.
 */
export async function attachOpportunitySourceLineage<T extends CandidateWithEvidence<T>>(
  candidates: T[],
  nodes: SourceNode[],
) {
  const nodeById = new Map(nodes.map(node => [node.id, node]));
  const archiveNoteIds = [...new Set(candidates.flatMap(candidate => candidate.evidence)
    .map(signal => nodeById.get(signal.id)?.source?.match(/^chatgpt-archive:(.+)$/)?.[1])
    .filter((id): id is string => Boolean(id)))];
  const sourceNotes = archiveNoteIds.length
    ? await db.note.findMany({
        where: { id: { in: archiveNoteIds }, tags: { contains: "#chatgpt-archive" } },
        select: { id: true, title: true },
      })
    : [];
  const titleById = new Map(sourceNotes.map(note => [note.id, note.title]));

  return candidates.map(candidate => ({
    ...candidate,
    evidence: candidate.evidence.map(signal => {
      const node = nodeById.get(signal.id);
      const sourceMatch = node?.source?.match(/^chatgpt-archive:(.+)$/);
      if (!sourceMatch) return { ...signal, sourceKind: node?.source ? "recorded" : "unlinked" };
      const lineage = readSourceLineage(node.description);
      const sourceTitle = titleById.get(sourceMatch[1]) ?? null;
      return {
        ...signal,
        sourceKind: "chatgpt-archive",
        sourceTitle,
        ...lineage,
        provenanceComplete: Boolean(sourceTitle && lineage.sourceMessageIndex !== null && lineage.evidenceExcerpt),
      };
    }),
  }));
}
