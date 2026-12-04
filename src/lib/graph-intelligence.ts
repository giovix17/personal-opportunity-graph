export type GraphNodeInput = { id: string; label: string; type: string; confidence: string };
export type GraphEdgeInput = { sourceId: string; targetId: string; approved: boolean; relevance?: number };
export type MemoryFactInput = { status: string; graphNodeId: string | null };

const TRUSTED = new Set(["DECLARED", "VERIFIED", "MANUAL"]);

export function buildGraphIntelligence(
  nodes: GraphNodeInput[],
  edges: GraphEdgeInput[],
  facts: MemoryFactInput[],
) {
  const ids = new Set(nodes.map((node) => node.id));
  const approvedEdges = edges.filter((edge) =>
    edge.approved && ids.has(edge.sourceId) && ids.has(edge.targetId) && edge.sourceId !== edge.targetId
  );
  const pendingEdges = edges.filter((edge) => !edge.approved);
  const degree = new Map<string, number>(nodes.map((node) => [node.id, 0]));
  for (const edge of approvedEdges) {
    degree.set(edge.sourceId, (degree.get(edge.sourceId) ?? 0) + 1);
    degree.set(edge.targetId, (degree.get(edge.targetId) ?? 0) + 1);
  }

  const rankedNodes = nodes
    .map((node) => ({ id: node.id, label: node.label, type: node.type, connections: degree.get(node.id) ?? 0 }))
    .sort((a, b) => b.connections - a.connections || a.label.localeCompare(b.label))
    .filter((node) => node.connections > 0)
    .slice(0, 5);

  const isolatedNodes = nodes
    .filter((node) => (degree.get(node.id) ?? 0) === 0)
    .slice(0, 8)
    .map(({ id, label, type }) => ({ id, label, type }));

  const byType: Record<string, number> = {};
  for (const node of nodes) byType[node.type] = (byType[node.type] ?? 0) + 1;

  const linkedFacts = facts.filter((fact) => fact.graphNodeId && ids.has(fact.graphNodeId)).length;
  return {
    totals: {
      nodes: nodes.length,
      approvedConnections: approvedEdges.length,
      pendingConnections: pendingEdges.length,
      trustedNodes: nodes.filter((node) => TRUSTED.has(node.confidence)).length,
      inferredNodes: nodes.filter((node) => !TRUSTED.has(node.confidence)).length,
      isolatedNodes: nodes.filter((node) => (degree.get(node.id) ?? 0) === 0).length,
      memoryFacts: facts.length,
      linkedMemoryFacts: linkedFacts,
    },
    byType,
    hubs: rankedNodes,
    isolated: isolatedNodes,
  };
}
