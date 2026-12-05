import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildExecutionFocus } from "@/lib/execution-focus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [projects, tasks, decisions, counts] = await Promise.all([
      db.project.findMany({
        select: { id: true, name: true, status: true },
        orderBy: { updatedAt: "desc" },
        take: 200,
      }),
      db.task.findMany({
        select: { id: true, projectId: true, title: true, completed: true, createdAt: true },
        orderBy: { createdAt: "asc" },
        take: 2000,
      }),
      db.decisionRecord.findMany({
        select: { id: true, title: true, status: true, reviewAt: true, confidence: true },
        orderBy: { reviewAt: "asc" },
        take: 200,
      }),
      Promise.all([db.project.count(), db.task.count(), db.decisionRecord.count()]),
    ]);

    const result = buildExecutionFocus(projects, tasks, decisions);
    const truncated = {
      projects: counts[0] > projects.length,
      tasks: counts[1] > tasks.length,
      decisions: counts[2] > decisions.length,
    };

    return NextResponse.json({
      ...result,
      coverage: { ...result.coverage, truncated, decisionReviewsAvailable: true },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Execution focus failed:", error);
    return NextResponse.json(
      { error: "Focus operativo temporaneamente non disponibile." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
