import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildKnowledgeQuality } from "@/lib/knowledge-quality";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const now = new Date();
    const [facts, nodes, edges, contradictions, relations, skills] = await Promise.all([
      db.memoryFact.findMany({
        select: { id: true, subjectKey: true, propertyKey: true, value: true, contextKey: true, status: true, confidence: true, sourceType: true, sourceTitle: true, evidenceExcerpt: true, lastVerifiedAt: true, confirmedAt: true, updatedAt: true, archivedAt: true, supersededById: true },
        orderBy: { updatedAt: "desc" }, take: 2000,
      }),
      db.graphNode.findMany({ select: { id: true, label: true, type: true, confidence: true, updatedAt: true }, take: 2000 }),
      db.graphEdge.findMany({ select: { sourceId: true, targetId: true, approved: true, confidence: true }, take: 5000 }),
      db.contradiction.findMany({ select: { id: true, subjectKey: true, propertyKey: true, status: true, createdAt: true }, where: { status: "OPEN" }, orderBy: { createdAt: "desc" }, take: 500 }),
      db.memoryRelation.findMany({ select: { id: true }, take: 2000 }),
      db.skill.findMany({ select: { name: true, category: true, currentLevel: true, targetLevel: true }, orderBy: { name: "asc" }, take: 500 }),
    ]);
    const result = buildKnowledgeQuality({ now, facts, nodes, edges, contradictions, relations, skills });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Knowledge quality analysis failed:", error);
    return NextResponse.json({ error: "Non è stato possibile analizzare la qualità della conoscenza." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
