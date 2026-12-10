import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildGraphConnectivity } from "@/lib/graph-connectivity";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const NODE_LIMIT = 5000;
const EDGE_LIMIT = 10000;

export async function GET() {
  try {
    const [nodes, edges, nodeCount, edgeCount] = await Promise.all([
      db.graphNode.findMany({
        where: { confidence: { not: "REJECTED" } },
        select: { id: true, label: true, type: true, confidence: true },
        orderBy: { updatedAt: "desc" }, take: NODE_LIMIT,
      }),
      db.graphEdge.findMany({
        where: {
          source: { confidence: { not: "REJECTED" } },
          target: { confidence: { not: "REJECTED" } },
        },
        select: { sourceId: true, targetId: true, approved: true, relevance: true, confidence: true },
        orderBy: { createdAt: "desc" }, take: EDGE_LIMIT,
      }),
      db.graphNode.count({ where: { confidence: { not: "REJECTED" } } }),
      db.graphEdge.count({
        where: { source: { confidence: { not: "REJECTED" } }, target: { confidence: { not: "REJECTED" } } },
      }),
    ]);
    const result = buildGraphConnectivity(nodes, edges, { nodes: NODE_LIMIT, edges: EDGE_LIMIT });
    return NextResponse.json({
      ...result,
      coverage: { ...result.coverage, totalNodes: nodeCount, totalEdges: edgeCount, truncated: nodeCount > NODE_LIMIT || edgeCount > EDGE_LIMIT },
      generatedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Graph connectivity analysis failed:", error);
    return NextResponse.json({ error: "Non è stato possibile analizzare la struttura del grafo." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
