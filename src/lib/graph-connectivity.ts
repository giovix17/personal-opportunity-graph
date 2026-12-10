export type GraphNodeInput = { id: string; label: string; type: string; confidence: string };
export type GraphEdgeInput = { sourceId: string; targetId: string; approved: boolean; relevance: number; confidence: string };

export function buildGraphConnectivity(nodes: GraphNodeInput[], edges: GraphEdgeInput[], limits: { nodes: number; edges: number }) {
  const nodeIds = new Set(nodes.map(node => node.id));
  const degree = new Map<string, number>();
  const adjacency = new Map<string, Set<string>>();
  const approvedDegree = new Map<string, number>();
  for (const node of nodes) {
    degree.set(node.id, 0);
    approvedDegree.set(node.id, 0);
    adjacency.set(node.id, new Set());
  }
  let danglingEdges = 0;
  let unapprovedEdges = 0;
  for (const edge of edges) {
    if (!nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId)) { danglingEdges++; continue; }
    degree.set(edge.sourceId, (degree.get(edge.sourceId) || 0) + 1);
    degree.set(edge.targetId, (degree.get(edge.targetId) || 0) + 1);
    adjacency.get(edge.sourceId)!.add(edge.targetId);
    adjacency.get(edge.targetId)!.add(edge.sourceId);
    if (edge.approved) {
      approvedDegree.set(edge.sourceId, (approvedDegree.get(edge.sourceId) || 0) + 1);
      approvedDegree.set(edge.targetId, (approvedDegree.get(edge.targetId) || 0) + 1);
    } else unapprovedEdges++;
  }

  const isolated = nodes.filter(node => degree.get(node.id) === 0).slice(0, 12).map(node => ({ id: node.id, label: node.label, type: node.type, confidence: node.confidence }));
  const hubs = [...nodes].map(node => ({ id: node.id, label: node.label, type: node.type, degree: degree.get(node.id) || 0, approvedDegree: approvedDegree.get(node.id) || 0 }))
    .filter(node => node.degree > 0).sort((a,b) => b.degree-a.degree || a.label.localeCompare(b.label, "it")).slice(0, 8);

  const visited = new Set<string>();
  let componentCount = 0;
  let largestComponent = 0;
  for (const node of nodes) {
    if (visited.has(node.id)) continue;
    componentCount++;
    let size = 0;
    const queue = [node.id];
    visited.add(node.id);
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor];
      size++;
      for (const neighbor of adjacency.get(current) || []) {
        if (!visited.has(neighbor)) { visited.add(neighbor); queue.push(neighbor); }
      }
    }
    largestComponent = Math.max(largestComponent, size);
  }

  const truncated = nodes.length >= limits.nodes || edges.length >= limits.edges;
  return {
    summary: {
      nodes: nodes.length, edges: edges.length,
      isolatedNodes: nodes.filter(node => degree.get(node.id) === 0).length,
      unapprovedEdges, danglingEdges, componentCount, largestComponent,
      connectedShare: nodes.length ? Math.round((largestComponent / nodes.length) * 100) : 0,
    },
    isolated, hubs,
    coverage: { truncated, nodeLimit: limits.nodes, edgeLimit: limits.edges },
    methodology: "Le componenti sono calcolate trattando le relazioni come non direzionali e includendo anche quelle non approvate: descrivono la struttura registrata, non la validità semantica dei collegamenti. Gli hub sono nodi con più relazioni, non necessariamente più importanti. Se il campione raggiunge un limite, conteggi e componenti possono essere parziali.",
  };
}
