export type KnowledgeFactInput = {
  id: string; subjectKey: string; propertyKey: string; value: string; contextKey: string | null;
  status: string; confidence: number; sourceType: string; sourceTitle: string | null;
  evidenceExcerpt: string | null; lastVerifiedAt: Date | null; confirmedAt: Date | null;
  updatedAt: Date; archivedAt: Date | null; supersededById: string | null;
};
export type KnowledgeNodeInput = { id: string; label: string; type: string; confidence: string; updatedAt: Date };
export type KnowledgeEdgeInput = { sourceId: string; targetId: string; approved: boolean; confidence: string };
export type KnowledgeSkillInput = { name: string; currentLevel: number; targetLevel: number; category: string };
export type KnowledgeQualityInput = {
  now: Date; facts: KnowledgeFactInput[]; nodes: KnowledgeNodeInput[]; edges: KnowledgeEdgeInput[];
  contradictions: { id: string; subjectKey: string; propertyKey: string; status: string; createdAt: Date }[];
  relations: { id: string }[]; skills: KnowledgeSkillInput[];
};

export function buildKnowledgeQuality(input: KnowledgeQualityInput) {
  const activeFacts = input.facts.filter(fact => !fact.archivedAt && !fact.supersededById);
  const proposed = activeFacts.filter(fact => fact.status === "PROPOSED");
  const confirmed = activeFacts.filter(fact => fact.status === "CONFIRMED");
  const staleCutoff = input.now.getTime() - 180 * 86_400_000;
  const stale = confirmed.filter(fact => !fact.lastVerifiedAt || fact.lastVerifiedAt.getTime() < staleCutoff);
  const missingEvidence = activeFacts.filter(fact => !fact.evidenceExcerpt?.trim() && !fact.sourceTitle?.trim());
  const openContradictions = input.contradictions.filter(item => item.status === "OPEN");
  const unapprovedEdges = input.edges.filter(edge => !edge.approved);
  const degree = new Map<string, number>();
  for (const edge of input.edges) {
    degree.set(edge.sourceId, (degree.get(edge.sourceId) || 0) + 1);
    degree.set(edge.targetId, (degree.get(edge.targetId) || 0) + 1);
  }
  const isolatedNodes = input.nodes.filter(node => !degree.has(node.id));
  const skillGaps = input.skills
    .filter(skill => skill.targetLevel > skill.currentLevel)
    .map(skill => ({ name: skill.name, category: skill.category, currentLevel: skill.currentLevel, targetLevel: skill.targetLevel, gap: skill.targetLevel - skill.currentLevel }))
    .sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name));
  const signals = [
    { id: "contradictions", label: "Contraddizioni aperte", count: openContradictions.length, severity: openContradictions.length ? "attention" : "clear", description: "Informazioni in conflitto che richiedono una decisione esplicita.", examples: openContradictions.slice(0, 5).map(item => ({ title: item.subjectKey, detail: item.propertyKey, date: item.createdAt.toISOString() })) },
    { id: "proposed", label: "Fatti da verificare", count: proposed.length, severity: proposed.length ? "attention" : "clear", description: "Informazioni proposte che non risultano ancora confermate.", examples: proposed.slice(0, 5).map(item => ({ title: item.subjectKey, detail: item.value.slice(0, 150), date: item.updatedAt.toISOString() })) },
    { id: "stale", label: "Fatti da ricontrollare", count: stale.length, severity: stale.length ? "review" : "clear", description: "Fatti confermati senza verifica recente (180 giorni) o senza data di verifica.", examples: stale.slice(0, 5).map(item => ({ title: item.subjectKey, detail: item.propertyKey, date: item.lastVerifiedAt?.toISOString() || null })) },
    { id: "evidence", label: "Evidenze da completare", count: missingEvidence.length, severity: missingEvidence.length ? "review" : "clear", description: "Fatti senza estratto di evidenza né titolo della fonte registrati.", examples: missingEvidence.slice(0, 5).map(item => ({ title: item.subjectKey, detail: item.propertyKey, date: item.updatedAt.toISOString() })) },
    { id: "edges", label: "Relazioni non approvate", count: unapprovedEdges.length, severity: unapprovedEdges.length ? "review" : "clear", description: "Collegamenti del grafo che non risultano ancora approvati.", examples: unapprovedEdges.slice(0, 5).map(item => ({ title: item.sourceId, detail: item.targetId, date: null })) },
    { id: "isolated", label: "Nodi senza connessioni", count: isolatedNodes.length, severity: isolatedNodes.length ? "info" : "clear", description: "Elementi del grafo senza archi registrati: potrebbero meritare un collegamento, ma non è detto che ne abbiano uno.", examples: isolatedNodes.slice(0, 5).map(item => ({ title: item.label, detail: item.type, date: item.updatedAt.toISOString() })) },
  ];
  return {
    summary: {
      facts: activeFacts.length, confirmed: confirmed.length, proposed: proposed.length,
      nodes: input.nodes.length, edges: input.edges.length, approvedEdges: input.edges.filter(edge => edge.approved).length,
      openContradictions: openContradictions.length, memoryRelations: input.relations.length,
      skillGaps: skillGaps.length, skills: input.skills.length,
    },
    signals, skillGaps: skillGaps.slice(0, 12),
    qualityScore: activeFacts.length ? Math.round((confirmed.length / activeFacts.length) * 100) : null,
    generatedAt: input.now.toISOString(),
    methodology: "Controlli deterministici sui metadati disponibili. Il punteggio indica la quota di fatti attivi marcati CONFIRMED, non la loro veridicità. Un nodo isolato non è automaticamente incompleto; una relazione non approvata non è necessariamente errata. Le soglie temporali sono euristiche e non modificano i dati.",
  };
}
