import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildProjectHealth } from "@/lib/project-health";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const PROJECT_LIMIT = 100;

export async function GET() {
  const now = new Date();
  try {
    const projects = await db.project.findMany({
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      take: PROJECT_LIMIT,
      select: { id: true, name: true, description: true, status: true, createdAt: true, updatedAt: true },
    });
    const projectIds = projects.map(project => project.id);
    const taskGroups = projectIds.length ? await db.task.groupBy({
      by: ["projectId", "completed"],
      where: { projectId: { in: projectIds } },
      _count: { _all: true },
    }) : [];
    const result = buildProjectHealth(projects, taskGroups, now);
    return NextResponse.json({
      ...result,
      coverage: { projectsAnalyzed: projects.length, projectLimit: PROJECT_LIMIT, mayBeTruncated: projects.length === PROJECT_LIMIT },
      generatedAt: now.toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Project health analysis failed:", error);
    return NextResponse.json({ error: "Non è stato possibile analizzare lo stato del portafoglio progetti." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
