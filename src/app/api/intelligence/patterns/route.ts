import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildPersonalPatterns } from "@/lib/personal-patterns";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const WINDOW_DAYS = 90;

export async function GET() {
  const now = new Date();
  const cutoff = new Date(now.getTime() - WINDOW_DAYS * 86_400_000);
  try {
    const [events, decisions, projects, taskGroups, factGroups, opportunityGroups, notes] = await Promise.all([
      db.memoryEvent.findMany({ where: { occurredAt: { gte: cutoff } }, select: { eventType: true, occurredAt: true }, orderBy: { occurredAt: "desc" }, take: 1000 }),
      db.decisionRecord.findMany({ where: { OR: [{ createdAt: { gte: cutoff } }, { reviewedAt: { gte: cutoff } }] }, select: { status: true, reviewedAt: true, learning: true, confidence: true }, orderBy: { updatedAt: "desc" }, take: 500 }),
      db.project.findMany({ select: { id: true, name: true, status: true, createdAt: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 500 }),
      db.task.groupBy({ by: ["completed"], _count: { _all: true } }),
      db.memoryFact.groupBy({ by: ["status"], where: { archivedAt: null, supersededById: null }, _count: { _all: true } }),
      db.opportunity.groupBy({ by: ["status"], where: { createdAt: { gte: cutoff } }, _count: { _all: true } }),
      db.note.findMany({ where: { createdAt: { gte: cutoff } }, select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1000 }),
    ]);
    const result = buildPersonalPatterns({ now, events, decisions, projects, taskGroups, factGroups, opportunityGroups, notes });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Personal pattern engine failed:", error);
    return NextResponse.json({ error: "Non è stato possibile analizzare i pattern personali." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
