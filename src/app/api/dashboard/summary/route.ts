import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Keep the home dashboard independent from full graph and opportunity payloads.
// The same visibility rules as /api/graph are applied to all graph aggregates.
const visibleNodeWhere = {
  confidence: { not: "REJECTED" },
  NOT: {
    AND: [
      { source: { startsWith: "chatgpt-archive:" } },
      { type: "KNOWLEDGE" },
    ],
  },
};

const visibleEdgeWhere = {
  source: {
    confidence: { not: "REJECTED" },
    NOT: {
      AND: [
        { source: { startsWith: "chatgpt-archive:" } },
        { type: "KNOWLEDGE" },
      ],
    },
  },
  target: {
    confidence: { not: "REJECTED" },
    NOT: {
      AND: [
        { source: { startsWith: "chatgpt-archive:" } },
        { type: "KNOWLEDGE" },
      ],
    },
  },
};

export async function GET() {
  try {
    const [nodes, edges, opportunities, nodeTypes] = await Promise.all([
      db.graphNode.count({ where: visibleNodeWhere }),
      db.graphEdge.count({ where: visibleEdgeWhere }),
      db.opportunity.count(),
      db.graphNode.groupBy({
        by: ["type"],
        where: visibleNodeWhere,
        _count: { _all: true },
      }),
    ]);

    return NextResponse.json({
      stats: { nodes, edges, opportunities },
      nodeTypes: nodeTypes.map(item => ({
        type: item.type,
        count: item._count._all,
      })),
    });
  } catch (error) {
    console.error("Dashboard summary failed:", error);
    return NextResponse.json(
      { error: "Riepilogo della panoramica temporaneamente non disponibile." },
      { status: 500 },
    );
  }
}
