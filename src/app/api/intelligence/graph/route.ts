import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildGraphIntelligence } from "@/lib/graph-intelligence";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [nodes, edges, facts] = await Promise.all([
      db.graphNode.findMany({
        where: { confidence: { not: "REJECTED" } },
        select: { id: true, label: true, type: true, confidence: true },
      }),
      db.graphEdge.findMany({
        select: { sourceId: true, targetId: true, approved: true, relevance: true },
      }),
      db.memoryFact.findMany({
        where: { archivedAt: null },
        select: { status: true, graphNodeId: true },
      }),
    ]);
    const intelligence = buildGraphIntelligence(nodes, edges, facts);
    return NextResponse.json(intelligence, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Graph intelligence analysis failed:", error);
    return NextResponse.json({ error: "Analisi del grafo temporaneamente non disponibile." }, { status: 503 });
  }
}
