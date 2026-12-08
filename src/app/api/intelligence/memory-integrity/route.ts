import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const now = new Date();
  const verificationCutoff = new Date(now.getTime() - 180 * 86_400_000);
  const eventCutoff = new Date(now.getTime() - 30 * 86_400_000);

  try {
    const [
      totalFacts, confirmedFacts, proposedFacts, archivedFacts,
      needsVerification, missingEvidence, openContradictions,
      recentEventsCount, recentContradictions, recentEvents,
      graphHypotheses, graphConfirmed,
    ] = await Promise.all([
      db.memoryFact.count(),
      db.memoryFact.count({ where: { status: "CONFIRMED", archivedAt: null, supersededById: null } }),
      db.memoryFact.count({ where: { status: "PROPOSED", archivedAt: null } }),
      db.memoryFact.count({ where: { archivedAt: { not: null } } }),
      db.memoryFact.count({ where: { status: "CONFIRMED", archivedAt: null, supersededById: null, OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: verificationCutoff } }] } }),
      db.memoryFact.count({ where: { archivedAt: null, OR: [{ sourceType: "UNKNOWN" }, { evidenceExcerpt: null }] } }),
      db.contradiction.count({ where: { status: "OPEN" } }),
      db.memoryEvent.count({ where: { occurredAt: { gte: eventCutoff } } }),
      db.contradiction.findMany({
        where: { status: "OPEN" },
        include: {
          factA: { select: { id: true, value: true, sourceTitle: true, confidence: true, sourceType: true } },
          factB: { select: { id: true, value: true, sourceTitle: true, confidence: true, sourceType: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 5,
      }),
      db.memoryEvent.findMany({
        include: { fact: { select: { id: true, value: true, sourceTitle: true } } },
        orderBy: { occurredAt: "desc" },
        take: 6,
      }),
      db.graphNode.count({ where: { confidence: "HYPOTHESIS" } }),
      db.graphNode.count({ where: { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } } }),
    ]);

    const evidenceCoverage = totalFacts
      ? Math.round(((totalFacts - missingEvidence) / totalFacts) * 100)
      : 0;

    return NextResponse.json({
      metrics: {
        totalFacts, confirmedFacts, proposedFacts, archivedFacts,
        needsVerification, missingEvidence, openContradictions,
        recentEventsCount, evidenceCoverage, graphHypotheses, graphConfirmed,
      },
      contradictions: recentContradictions.map(item => ({
        id: item.id, subjectKey: item.subjectKey, propertyKey: item.propertyKey,
        contextKey: item.contextKey, createdAt: item.createdAt.toISOString(),
        factA: item.factA, factB: item.factB,
      })),
      events: recentEvents.map(item => ({
        id: item.id, eventType: item.eventType, actor: item.actor,
        occurredAt: item.occurredAt.toISOString(),
        fact: item.fact,
      })),
      generatedAt: now.toISOString(),
      methodology: "La verifica si basa su fatti confermati, provenienza, evidenze, verifiche negli ultimi 180 giorni e contraddizioni ancora aperte. Non modifica né interpreta automaticamente i dati.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Memory integrity report failed:", error);
    return NextResponse.json({ error: "Il controllo di integrità della memoria non è al momento disponibile." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
