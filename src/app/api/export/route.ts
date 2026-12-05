import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { createBackupIntegrity } from "@/lib/backup-integrity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const data = await db.$transaction(async tx => {
      const [
        nodes,edges,opportunities,projects,tasks,notes,skills,messages,ideas,
        thesisSections,snapshots,decisionRecords,memoryFacts,memoryEvents,contradictions,memoryRelations,
      ] = await Promise.all([
        tx.graphNode.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.graphEdge.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.opportunity.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.project.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.task.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.note.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.skill.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.message.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.idea.findMany({orderBy:{id:"asc"}}),
        tx.thesisSection.findMany({orderBy:[{order:"asc"},{id:"asc"}]}),
        tx.snapshot.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.decisionRecord.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.memoryFact.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.memoryEvent.findMany({orderBy:[{occurredAt:"asc"},{id:"asc"}]}),
        tx.contradiction.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
        tx.memoryRelation.findMany({orderBy:[{createdAt:"asc"},{id:"asc"}]}),
      ]);
      return {nodes,edges,opportunities,projects,tasks,notes,skills,messages,ideas,thesisSections,snapshots,decisionRecords,memoryFacts,memoryEvents,contradictions,memoryRelations};
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 10000, timeout: 30000 });

    const backup = {
      format: "personal-opportunity-graph-backup",
      version: 4,
      schemaVersion: "temporal-memory-v3",
      exportedAt: new Date().toISOString(),
      derivedData: { vectorEmbeddings: "not-included-rebuildable" },
      integrity: createBackupIntegrity(data),
      data,
    };

    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="personal-opportunity-graph-backup-v4.json"',
        "Cache-Control": "no-store",
        "X-Backup-Version": "4",
        "X-Backup-Integrity": "sha256",
      },
    });
  } catch (error) {
    console.error("Backup export failed:",error);
    return NextResponse.json({ error: "Backup non riuscito. I dati originali non sono stati modificati." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
