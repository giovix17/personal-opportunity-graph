import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { getEmbedding } from "@/lib/embeddings";
import { detectPropertyContradiction } from "@/lib/memory-facts";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  subjectKey: z.string().trim().min(1).max(120),
  propertyKey: z.string().trim().min(2).max(160).regex(/^[a-zA-Z0-9._-]+$/),
  value: z.string().trim().min(1).max(2000),
  contextKey: z.string().trim().max(160).nullable().optional(),
  sourceType: z.string().trim().min(1).max(80).default("USER"),
  sourceId: z.string().trim().max(200).nullable().optional(),
  confidence: z.number().min(0).max(1).default(0.7),
  duplicateAction: z.enum(["variant", "merge"]).optional(),
  relatedFactId: z.string().optional(),
});

type DuplicateRow = { id: string; value: string; lexicalSimilarity: number; semanticSimilarity: number };

function vectorLiteral(values: number[]) {
  return "[" + values.join(",") + "]";
}

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const take = Math.max(1, Math.min(100, Number(searchParams.get("take") || 50)));
    const facts = await db.memoryFact.findMany({
      where: { archivedAt: null },
      orderBy: [{ updatedAt: "desc" }],
      take,
      include: { relationsFrom: true, relationsTo: true },
    });
    return NextResponse.json({ facts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Memory facts load failed:", error);
    return NextResponse.json({ error: "Memoria temporale non disponibile. Verifica che la migrazione sia stata applicata." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Fatto non valido.", details: parsed.error.flatten() }, { status: 400 });
    const input = parsed.data;
    const contextKey = input.contextKey || null;
    const embedding = process.env.GEMINI_API_KEY
      ? await getEmbedding([input.subjectKey, input.propertyKey, contextKey || "", input.value].join("\n")).catch(() => null)
      : null;
    const vector = embedding ? vectorLiteral(embedding) : null;

    let candidates: DuplicateRow[] = [];
    if (vector) {
      candidates = await db.$queryRaw<DuplicateRow[]>(Prisma.sql`
        SELECT "id", "value",
          similarity(lower("value"), lower(${input.value}))::float8 AS "lexicalSimilarity",
          CASE WHEN "embedding" IS NULL THEN 0::float8 ELSE (1 - ("embedding" <=> ${vector}::vector))::float8 END AS "semanticSimilarity"
        FROM "MemoryFact"
        WHERE "subjectKey" = ${input.subjectKey}
          AND "propertyKey" = ${input.propertyKey}
          AND "contextKey" IS NOT DISTINCT FROM ${contextKey}
          AND "archivedAt" IS NULL
          AND "status" <> 'ARCHIVED'
        ORDER BY GREATEST(
          similarity(lower("value"), lower(${input.value})),
          CASE WHEN "embedding" IS NULL THEN 0 ELSE 1 - ("embedding" <=> ${vector}::vector) END
        ) DESC
        LIMIT 5
      `);
    } else {
      candidates = await db.$queryRaw<DuplicateRow[]>(Prisma.sql`
        SELECT "id", "value",
          similarity(lower("value"), lower(${input.value}))::float8 AS "lexicalSimilarity",
          0::float8 AS "semanticSimilarity"
        FROM "MemoryFact"
        WHERE "subjectKey" = ${input.subjectKey}
          AND "propertyKey" = ${input.propertyKey}
          AND "contextKey" IS NOT DISTINCT FROM ${contextKey}
          AND "archivedAt" IS NULL
          AND "status" <> 'ARCHIVED'
        ORDER BY similarity(lower("value"), lower(${input.value})) DESC
        LIMIT 5
      `);
    }

    const duplicates = candidates.filter(item => item.lexicalSimilarity >= 0.68 || item.semanticSimilarity >= 0.88);
    if (duplicates.length && !input.duplicateAction) {
      return NextResponse.json({
        requiresDecision: true,
        duplicateCandidates: duplicates.map(item => ({
          id: item.id, value: item.value,
          lexicalSimilarity: Number(item.lexicalSimilarity.toFixed(3)),
          semanticSimilarity: Number(item.semanticSimilarity.toFixed(3)),
        })),
        message: "Sono già presenti informazioni simili. Scegli se collegare questa informazione come variante o aggiungere la nuova fonte al fatto esistente.",
      });
    }

    if (duplicates.length && input.duplicateAction) {
      const selected = duplicates.find(item => item.id === input.relatedFactId);
      if (!selected) return NextResponse.json({ error: "Seleziona uno dei fatti simili proposti." }, { status: 400 });
      if (input.duplicateAction === "merge") {
        const event = await db.memoryEvent.create({
          data: {
            factId: selected.id, eventType: "source_added", actor: "USER",
            sourceType: input.sourceType, sourceId: input.sourceId || null,
            metadata: { submittedValue: input.value, contextKey, confidence: input.confidence },
          },
        });
        return NextResponse.json({ mergedInto: selected.id, eventId: event.id, created: false });
      }
      const fact = await db.$transaction(async tx => {
        const created = await tx.memoryFact.create({
          data: {
            subjectKey: input.subjectKey, propertyKey: input.propertyKey, value: input.value,
            contextKey, sourceType: input.sourceType, sourceId: input.sourceId || null,
            confidence: input.confidence, status: "PROPOSED", validFrom: null,
            observedAt: new Date(),
          },
        });
        await tx.memoryRelation.create({
          data: { sourceFactId: created.id, targetFactId: selected.id, relationType: "VARIANT_OF" },
        });
        await tx.memoryEvent.create({
          data: { factId: created.id, eventType: "created", actor: "USER", sourceType: input.sourceType, sourceId: input.sourceId || null, nextState: { value: input.value, status: "PROPOSED" } },
        });
        if (vector) await tx.$executeRaw`UPDATE "MemoryFact" SET "embedding" = ${vector}::vector WHERE "id" = ${created.id}`;
        return created;
      });
      return NextResponse.json({ fact, linkedAs: "VARIANT_OF" }, { status: 201 });
    }

    const created = await db.$transaction(async tx => {
      const fact = await tx.memoryFact.create({
        data: {
          subjectKey: input.subjectKey, propertyKey: input.propertyKey, value: input.value,
          contextKey, sourceType: input.sourceType, sourceId: input.sourceId || null,
          confidence: input.confidence, status: "PROPOSED", validFrom: null,
          observedAt: new Date(),
        },
      });
      if (vector) await tx.$executeRaw`UPDATE "MemoryFact" SET "embedding" = ${vector}::vector WHERE "id" = ${fact.id}`;
      await tx.memoryEvent.create({
        data: { factId: fact.id, eventType: "created", actor: input.sourceType === "CHATGPT_ARCHIVE" ? "IMPORT" : "USER", sourceType: input.sourceType, sourceId: input.sourceId || null, nextState: { value: input.value, status: "PROPOSED", validFrom: null } },
      });

      const previousFacts = await tx.memoryFact.findMany({
        where: {
          subjectKey: input.subjectKey, propertyKey: input.propertyKey,
          contextKey, id: { not: fact.id }, validTo: null, archivedAt: null,
          status: { not: "ARCHIVED" },
        },
        select: { id: true, subjectKey: true, propertyKey: true, value: true, contextKey: true, validFrom: true, validTo: true },
      });
      let contradictionCount = 0;
      for (const previous of previousFacts) {
        if (!detectPropertyContradiction(previous, fact)) continue;
        const contradiction = await tx.contradiction.create({
          data: {
            subjectKey: input.subjectKey, propertyKey: input.propertyKey, contextKey,
            factAId: previous.id, factBId: fact.id, status: "OPEN",
          },
        });
        await tx.memoryEvent.create({
          data: { factId: previous.id, eventType: "contradicted", actor: "SYSTEM", metadata: { contradictionId: contradiction.id, conflictingFactId: fact.id } },
        });
        contradictionCount++;
      }
      return { fact, contradictionCount };
    });
    return NextResponse.json({ ...created, semanticDeduplication: Boolean(vector), lexicalDeduplication: true }, { status: 201 });
  } catch (error) {
    console.error("Memory fact create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile registrare il fatto. La memoria esistente non è stata modificata." }, { status: 500 });
  }
}
