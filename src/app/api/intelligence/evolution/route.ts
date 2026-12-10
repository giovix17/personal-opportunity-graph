import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DAY = 86_400_000;

async function readCurrentMetrics() {
  const [nodes, projects, opportunities] = await Promise.all([
    db.graphNode.count(),
    db.project.count(),
    db.opportunity.count(),
  ]);
  return { nodes, projects, opportunities };
}

export async function GET() {
  const now = new Date();
  const activityCutoff = new Date(now.getTime() - 30 * DAY);
  const decisionCutoff = new Date(now.getTime() - 90 * DAY);

  try {
    const [current, snapshots, eventGroups, recentEvents, reviewedDecisions, reviewsCount, decisionLearning, openDecisions, overdueDecisions] = await Promise.all([
      readCurrentMetrics(),
      db.snapshot.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
      db.memoryEvent.groupBy({
        by: ["eventType"],
        where: { occurredAt: { gte: activityCutoff } },
        _count: { _all: true },
      }),
      db.memoryEvent.findMany({
        where: { occurredAt: { gte: activityCutoff } },
        select: { id: true, eventType: true, actor: true, occurredAt: true },
        orderBy: { occurredAt: "desc" },
        take: 8,
      }),
      db.decisionRecord.findMany({
        where: { status: "REVIEWED", reviewedAt: { gte: activityCutoff } },
        select: { id: true, title: true, reviewedAt: true, confidence: true },
        orderBy: { reviewedAt: "desc" },
        take: 5,
      }),
      db.decisionRecord.count({
        where: { status: "REVIEWED", reviewedAt: { gte: activityCutoff } },
      }),
      db.decisionRecord.findMany({
        where: { status: "REVIEWED", reviewedAt: { gte: decisionCutoff } },
        select: { confidence: true, learning: true },
      }),
      db.decisionRecord.count({ where: { status: "OPEN" } }),
      db.decisionRecord.count({ where: { status: "OPEN", reviewAt: { lt: now } } }),
    ]);

    const latestSnapshot = snapshots[0] || null;
    const delta = latestSnapshot ? {
      nodes: current.nodes - latestSnapshot.nodes,
      projects: current.projects - latestSnapshot.projects,
      opportunities: current.opportunities - latestSnapshot.opportunities,
    } : null;

    return NextResponse.json({
      current,
      latestSnapshot,
      delta,
      snapshots: [...snapshots].reverse(),
      decisionAnalytics: {
        reviewedLast90Days: decisionLearning.length,
        learningCaptured: decisionLearning.filter(item => Boolean(item.learning?.trim())).length,
        learningCaptureRate: decisionLearning.length
          ? Math.round((decisionLearning.filter(item => Boolean(item.learning?.trim())).length / decisionLearning.length) * 100)
          : 0,
        averageDeclaredConfidence: decisionLearning.length
          ? Math.round((decisionLearning.reduce((sum, item) => sum + item.confidence, 0) / decisionLearning.length) * 10) / 10
          : null,
        openDecisions,
        overdueDecisions,
      },
      activity: {
        since: activityCutoff.toISOString(),
        memoryEvents30d: eventGroups.reduce((sum, item) => sum + item._count._all, 0),
        decisionReviews30d: reviewsCount,
        eventTypes: eventGroups.map(item => ({ type: item.eventType, count: item._count._all })),
        recentEvents,
        recentDecisionReviews: reviewedDecisions,
      },
      generatedAt: now.toISOString(),
      methodology: "I trend confrontano il conteggio attuale di nodi, progetti e opportunità con l'ultimo punto di progresso registrato manualmente. Eventi di memoria e revisioni decisionali sono attività osservate negli ultimi 30 giorni. Non vengono inferiti progressi storici per competenze o attività prive di uno storico.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Evolution tracker load failed:", error);
    return NextResponse.json({ error: "Il tracker evolutivo non è al momento disponibile." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST() {
  try {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);
    const nextDay = new Date(dayStart.getTime() + DAY);
    const existing = await db.snapshot.findFirst({
      where: { createdAt: { gte: dayStart, lt: nextDay } },
      orderBy: { createdAt: "desc" },
    });

    if (existing) {
      return NextResponse.json({ snapshot: existing, alreadyCapturedToday: true });
    }

    const metrics = await readCurrentMetrics();
    const snapshot = await db.snapshot.create({ data: metrics });
    return NextResponse.json({ snapshot, alreadyCapturedToday: false }, { status: 201 });
  } catch (error) {
    console.error("Evolution snapshot capture failed:", error);
    return NextResponse.json({ error: "Non è stato possibile registrare il punto di progresso." }, { status: 503 });
  }
}
