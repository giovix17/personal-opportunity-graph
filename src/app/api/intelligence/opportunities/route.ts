import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildOpportunityCandidates } from "@/lib/opportunity-intelligence";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [nodes, edges, skills, opportunities] = await Promise.all([
      db.graphNode.findMany({
        where: { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } },
        select: { id: true, type: true, label: true, description: true, confidence: true },
        take: 100,
        orderBy: { updatedAt: "desc" },
      }),
      db.graphEdge.findMany({
        where: { approved: true },
        select: { sourceId: true, targetId: true, type: true, motivation: true, relevance: true },
        take: 250,
      }),
      db.skill.findMany({ select: { name: true, category: true, currentLevel: true, targetLevel: true } }),
      db.opportunity.findMany({ select: { name: true, status: true }, take: 100 }),
    ]);
    const items = buildOpportunityCandidates(nodes, edges, skills, opportunities);
    return NextResponse.json({
      items,
      meta: {
        confirmedSignals: nodes.length,
        approvedConnections: edges.length,
        generatedAt: new Date().toISOString(),
        method: "deterministic-evidence-rules",
        persisted: false,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Opportunity intelligence failed:", error);
    return NextResponse.json({ error: "Il radar delle opportunità non è temporaneamente disponibile.", items: [] }, { status: 503 });
  }
}
