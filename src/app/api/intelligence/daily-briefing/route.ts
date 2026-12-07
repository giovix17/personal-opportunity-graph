import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildDailyBriefing } from "@/lib/daily-briefing";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const now = new Date();
  const taskCutoff = new Date(now.getTime() - 14 * 86_400_000);
  const notesCutoff = new Date(now.getTime() - 7 * 86_400_000);
  try {
    const [projects, tasks, decisions, recentNotes, projectCount, taskCount, openTaskCount, decisionCount] = await Promise.all([
      db.project.findMany({ select: { id: true, name: true, status: true }, orderBy: { updatedAt: "desc" }, take: 200 }),
      db.task.findMany({ select: { id: true, projectId: true, title: true, completed: true, createdAt: true }, orderBy: { createdAt: "asc" }, take: 500 }),
      db.decisionRecord.findMany({ where: { status: "OPEN", reviewAt: { lte: now } }, select: { id: true, title: true, status: true, reviewAt: true }, orderBy: { reviewAt: "asc" }, take: 100 }),
      db.note.count({ where: { createdAt: { gte: notesCutoff } } }),
      db.project.count(),
      db.task.count(),\n      db.task.count({ where: { completed: false } }),
      db.decisionRecord.count({ where: { status: "OPEN", reviewAt: { lte: now } } }),
    ]);
    const result = buildDailyBriefing({ projects, tasks, decisions, recentNotes, openTasksTotal: openTaskCount, now });
    return NextResponse.json({
      ...result,
      coverage: {
        projectsAnalyzed: projects.length,
        olderOpenTasksAnalyzed: tasks.length,
        dueDecisionsAnalyzed: decisions.length,
        truncated: { projects: projectCount > projects.length, tasks: taskCount > tasks.length, decisions: decisionCount > decisions.length },
      },
      generatedAt: now.toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Daily intelligence briefing failed:", error);
    return NextResponse.json({ error: "Il briefing non è al momento disponibile." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
