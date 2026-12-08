import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const trustedGraphConfidence = ["DECLARED", "VERIFIED", "MANUAL"];

function parseScores(value: string) {
  try {
    const parsed = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function GET() {
  const now = new Date();
  try {
    const [facts, skills, projects, opportunities, trustedSignals, hypotheses] = await Promise.all([
      db.memoryFact.findMany({
        where: {
          status: "CONFIRMED",
          archivedAt: null,
          supersededById: null,
          OR: [{ validTo: null }, { validTo: { gte: now } }],
        },
        select: {
          id: true, propertyKey: true, value: true, contextKey: true,
          sourceType: true, sourceTitle: true, confidence: true,
          lastVerifiedAt: true, confirmedAt: true, updatedAt: true,
        },
        orderBy: [{ lastVerifiedAt: "desc" }, { updatedAt: "desc" }],
        take: 30,
      }),
      db.skill.findMany({
        select: { id: true, name: true, category: true, currentLevel: true, targetLevel: true },
        orderBy: [{ category: "asc" }, { currentLevel: "desc" }, { name: "asc" }],
        take: 12,
      }),
      db.project.findMany({
        select: { id: true, name: true, description: true, status: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
      db.opportunity.findMany({
        select: { id: true, name: true, description: true, status: true, weightedScore: true, updatedAt: true },
        orderBy: [{ weightedScore: "desc" }, { updatedAt: "desc" }],
        take: 5,
      }),
      db.graphNode.findMany({
        where: { confidence: { in: trustedGraphConfidence } },
        select: { id: true, label: true, type: true, confidence: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 12,
      }),
      db.graphNode.findMany({
        where: { confidence: "HYPOTHESIS" },
        select: { id: true, label: true, type: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
    ]);

    const projectIds = projects.map(project => project.id);
    const taskGroups = projectIds.length
      ? await db.task.groupBy({
          by: ["projectId", "completed"],
          where: { projectId: { in: projectIds } },
          _count: { _all: true },
        })
      : [];
    const taskCounts = new Map<string, { total: number; completed: number }>();
    for (const group of taskGroups) {
      const current = taskCounts.get(group.projectId) || { total: 0, completed: 0 };
      current.total += group._count._all;
      if (group.completed) current.completed += group._count._all;
      taskCounts.set(group.projectId, current);
    }

    return NextResponse.json({
      facts: facts.map(fact => ({
        ...fact,
        confidence: Math.round(fact.confidence * 100),
        lastVerifiedAt: fact.lastVerifiedAt?.toISOString() ?? null,
        confirmedAt: fact.confirmedAt?.toISOString() ?? null,
        updatedAt: fact.updatedAt.toISOString(),
      })),
      skills,
      projects: projects.map(project => ({
        ...project,
        updatedAt: project.updatedAt.toISOString(),
        tasks: taskCounts.get(project.id) || { total: 0, completed: 0 },
      })),
      opportunities: opportunities.map(item => ({
        ...item,
        scores: parseScores(item.weightedScore === null ? "{}" : JSON.stringify({ weighted: item.weightedScore })),
        updatedAt: item.updatedAt.toISOString(),
      })),
      trustedSignals,
      hypotheses: hypotheses.map(item => ({ ...item, updatedAt: item.updatedAt.toISOString() })),
      generatedAt: now.toISOString(),
      methodology: "Il profilo usa solo fatti confermati e non archiviati, competenze e progetti registrati, opportunità già salvate e segnali del grafo dichiarati o confermati. Le ipotesi sono mostrate separatamente e non contribuiscono al profilo verificato.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Digital twin report failed:", error);
    return NextResponse.json({ error: "Il Digital Twin non è al momento disponibile." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
