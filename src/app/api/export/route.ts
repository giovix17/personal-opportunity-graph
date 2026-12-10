import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type OptionalRead<T> = { value: T; available: boolean };

/**
 * Temporal-memory tables may not exist yet on a deployment whose additive
 * migrations have not been approved/applied. Omit only a confirmed missing
 * table; all other database failures must fail the export rather than silently
 * producing an incomplete backup.
 */
async function readOptionalTable<T>(query: () => Promise<T>): Promise<OptionalRead<T>> {
  try {
    return { value: await query(), available: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return { value: [] as unknown as T, available: false };
    }
    throw error;
  }
}

/** Stable JSON representation: object keys are sorted recursively, array order is preserved. */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
}

export async function GET() {
  try {
    const [
      nodes, edges, opportunities, projects, tasks, notes, skills, messages, ideas, thesisSections, snapshots,
      memoryFacts, memoryEvents, memoryRelations, contradictions, decisions, privacyPreference,
    ] = await Promise.all([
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
      readOptionalTable(() => db.memoryFact.findMany()),
      readOptionalTable(() => db.memoryEvent.findMany()),
      readOptionalTable(() => db.memoryRelation.findMany()),
      readOptionalTable(() => db.contradiction.findMany()),
      readOptionalTable(() => db.decisionRecord.findMany()),
      readOptionalTable(() => db.privacyPreference.findMany()),
    ]);

    const data = {
      nodes, edges, opportunities, projects, tasks, notes, skills, messages, ideas, thesisSections, snapshots,
      memoryFacts: memoryFacts.value,
      memoryEvents: memoryEvents.value,
      memoryRelations: memoryRelations.value,
      contradictions: contradictions.value,
      decisions: decisions.value,
      privacyPreferences: privacyPreference.value,
    };
    const optionalModels = [
      ["MemoryFact", memoryFacts.available],
      ["MemoryEvent", memoryEvents.available],
      ["MemoryRelation", memoryRelations.available],
      ["Contradiction", contradictions.available],
      ["DecisionRecord", decisions.available],
      ["PrivacyPreference", privacyPreference.available],
    ] as const;
    const exportedAt = new Date().toISOString();
    const payload = {
      format: "personal-opportunity-graph-backup",
      version: 3,
      exportedAt,
      schema: "personal-intelligence-system",
      completeness: {
        includedModels: [
          "GraphNode", "GraphEdge", "Opportunity", "Project", "Task", "Note", "Skill",
          "Message", "Idea", "ThesisSection", "Snapshot",
          ...optionalModels.filter(([, available]) => available).map(([name]) => name),
        ],
        omittedOptionalModels: optionalModels.filter(([, available]) => !available).map(([name]) => name),
        note: "Gli embedding vettoriali sono dati derivati e non sono inclusi. I modelli opzionali assenti per migrazioni non applicate sono dichiarati, non simulati come esportati.",
      },
      data,
    };

    // Hash the JSON-safe payload, not the pretty-printed response. Consumers can
    // verify it by removing "integrity" and hashing canonical JSON with SHA-256.
    const jsonSafePayload = JSON.parse(JSON.stringify(payload));
    const sha256 = createHash("sha256").update(canonicalJson(jsonSafePayload)).digest("hex");
    const backup = {
      ...payload,
      integrity: {
        algorithm: "SHA-256",
        digest: sha256,
        scope: "canonical JSON of the complete payload excluding the integrity field",
      },
    };

    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="personal-intelligence-system-backup-v3.json"',
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Backup export failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { error: "Backup non riuscito. I dati originali non sono stati modificati." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
