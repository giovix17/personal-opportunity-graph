import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { detectPropertyContradiction, normalizeFactValue } from "@/lib/memory-facts";

type ImportedFactInput = {
  propertyKey: string;
  value: string;
  sourceId: string;
  contextKey?: string | null;
  confidence: number;
};

type SimilarFact = { id: string; value: string; lexicalSimilarity: number; semanticSimilarity: number };

export async function ingestImportedMemoryFact(input: ImportedFactInput) {
  const subjectKey = "user";
  const sourceType = "CHATGPT_ARCHIVE";
  const contextKey = input.contextKey || null;
  // Make archive retries idempotent before any expensive or external work.
  const sourceFacts = await db.memoryFact.findMany({
    where: { subjectKey, propertyKey: input.propertyKey, contextKey, sourceType, sourceId: input.sourceId, archivedAt: null },
    select: { id: true, value: true },
  });
  const alreadyImported = sourceFacts.find(item => normalizeFactValue(item.value) === normalizeFactValue(input.value));
  if (alreadyImported) {
    return { created: false, mergedInto: alreadyImported.id, contradictionCount: 0, duplicateSource: true };
  }

  // Lexical ranking is sufficient here: imported facts are merged only on exact normalized equality.
  const candidates = await db.$queryRaw<SimilarFact[]>(Prisma.sql`
    SELECT "id", "value",
      similarity(lower("value"), lower(${input.value}))::float8 AS "lexicalSimilarity",
      0::float8 AS "semanticSimilarity"
    FROM "MemoryFact"
    WHERE "subjectKey" = ${subjectKey} AND "propertyKey" = ${input.propertyKey}
      AND "contextKey" IS NOT DISTINCT FROM ${contextKey}
      AND "archivedAt" IS NULL AND "status" <> 'ARCHIVED'
    ORDER BY similarity(lower("value"), lower(${input.value})) DESC
    LIMIT 5
  `);

  const duplicate = candidates.find(item => normalizeFactValue(item.value) === normalizeFactValue(input.value));
  if (duplicate) {
    await db.memoryEvent.create({
      data: {
        factId: duplicate.id, eventType: "source_added", actor: "IMPORT",
        sourceType, sourceId: input.sourceId,
        metadata: { importedValue: input.value, confidence: input.confidence, duplicateMatch: true },
      },
    });
    return { created: false, mergedInto: duplicate.id, contradictionCount: 0 };
  }

  return db.$transaction(async tx => {
    const fact = await tx.memoryFact.create({
      data: {
        subjectKey, propertyKey: input.propertyKey, value: input.value,
        contextKey, sourceType, sourceId: input.sourceId,
        confidence: input.confidence, status: "PROPOSED",
        observedAt: new Date(), validFrom: null, confirmedAt: null, lastVerifiedAt: null,
      },
    });
    if (vector) await tx.$executeRaw`UPDATE "MemoryFact" SET "embedding" = ${vector}::vector WHERE "id" = ${fact.id}`;
    await tx.memoryEvent.create({
      data: {
        factId: fact.id, eventType: "created", actor: "IMPORT", sourceType, sourceId: input.sourceId,
        nextState: { status: "PROPOSED", validFrom: null, value: input.value },
      },
    });

    const previous = await tx.memoryFact.findMany({
      where: { subjectKey, propertyKey: input.propertyKey, contextKey, id: { not: fact.id }, validTo: null, archivedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, subjectKey: true, propertyKey: true, value: true, contextKey: true, validFrom: true, validTo: true },
    });
    let contradictionCount = 0;
    for (const oldFact of previous) {
      if (!detectPropertyContradiction(oldFact, fact)) continue;
      const contradiction = await tx.contradiction.create({
        data: { subjectKey, propertyKey: input.propertyKey, contextKey, factAId: oldFact.id, factBId: fact.id, status: "OPEN" },
      });
      await tx.memoryEvent.create({
        data: { factId: oldFact.id, eventType: "contradicted", actor: "SYSTEM", metadata: { contradictionId: contradiction.id, conflictingFactId: fact.id } },
      });
      contradictionCount++;
    }
    return { created: true, factId: fact.id, contradictionCount };
  });
}
