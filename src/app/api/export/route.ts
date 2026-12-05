import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createBackupIntegrity } from "@/lib/backup-integrity";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [nodes, edges, opportunities, projects, tasks, notes, skills, messages, ideas, thesisSections, snapshots, decisionRecords, memoryFacts, memoryEvents, contradictions, memoryRelations] = await Promise.all([
      db.graphNode.findMany(),
      db.graphEdge.findMany(),
      db.opportunity.findMany(),
      db.project.findMany(),
      db.task.findMany(),
      db.note.findMany(),
      db.skill.findMany(),
      db.message.findMany(),
      db.idea.findMany(),
      db.thesisSection.findMany({ orderBy: { order: "asc" } }),
      db.snapshot.findMany({ orderBy: { createdAt: "asc" } }),
      db.decisionRecord.findMany({ orderBy: { createdAt: "asc" } }),
      db.memoryFact.findMany({ orderBy: { createdAt: "asc" } }),
      db.memoryEvent.findMany({ orderBy: { occurredAt: "asc" } }),
      db.contradiction.findMany({ orderBy: { createdAt: "asc" } }),
      db.memoryRelation.findMany({ orderBy: { createdAt: "asc" } }),
    ]);

    const data = { nodes, edges, opportunities, projects, tasks, notes, skills, messages, ideas, thesisSections, snapshots, decisionRecords, memoryFacts, memoryEvents, contradictions, memoryRelations };
    const backup = {
      format: "personal-opportunity-graph-backup",
      version: 4,
      exportedAt: new Date().toISOString(),
      integrity: createBackupIntegrity(data),
      data,
    };

    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="personal-opportunity-graph-backup.json"',
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Backup non riuscito. I dati originali non sono stati modificati." }, { status: 500 });
  }
}
