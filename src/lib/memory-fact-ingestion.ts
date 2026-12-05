import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { detectPropertyContradiction, normalizeFactValue } from "@/lib/memory-facts";

type ImportedFactInput = {
  propertyKey: string;
  value: string;
  sourceId: string;
  sourceTitle: string;
  contextKey?: string | null;
  confidence: number;
  evidenceExcerpt: string;
  sourceMessageIndex: number;
  graphNodeId?: string | null;
};
type SimilarFact = { id: string; value: string; graphNodeId: string | null };

export async function ingestImportedMemoryFact(input: ImportedFactInput) {
  const subjectKey = "user";
  const sourceType = "CHATGPT_ARCHIVE";
  const sourceAuthor = "USER";
  const contextKey = input.contextKey?.trim() || null;
  const evidenceExcerpt = input.evidenceExcerpt.slice(0, 400);
  const eventMetadata = {
    importedValue: input.value,
    sourceTitle: input.sourceTitle,
    confidence: input.confidence,
    sourceAuthor,
    sourceMessageIndex: input.sourceMessageIndex,
    evidenceExcerpt,
    graphNodeId: input.graphNodeId || null,
    contextKey,
  };

  // Serializable transaction keeps concurrent import retries from creating duplicate facts.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await db.$transaction(async tx => {
        const sourceFacts = await tx.memoryFact.findMany({
          where: { subjectKey, propertyKey: input.propertyKey, contextKey, sourceType, sourceId: input.sourceId, archivedAt: null, status: { not: "ARCHIVED" } },
          select: { id: true, value: true, graphNodeId: true, evidenceExcerpt: true, sourceTitle: true },
        });
        const alreadyImported = sourceFacts.find(item => normalizeFactValue(item.value) === normalizeFactValue(input.value));
        if (alreadyImported) {
          const patch: { graphNodeId?: string; evidenceExcerpt?: string; sourceAuthor?: string; sourceMessageIndex?: number; sourceTitle?: string } = {};
          if (!alreadyImported.graphNodeId && input.graphNodeId) patch.graphNodeId = input.graphNodeId;
          if (!alreadyImported.sourceTitle) patch.sourceTitle = input.sourceTitle;
          if (!alreadyImported.evidenceExcerpt) {
            patch.evidenceExcerpt = evidenceExcerpt;
            patch.sourceAuthor = sourceAuthor;
            patch.sourceMessageIndex = input.sourceMessageIndex;
          }
          if (Object.keys(patch).length) await tx.memoryFact.update({ where: { id: alreadyImported.id }, data: patch });
          return { created: false, mergedInto: alreadyImported.id, contradictionCount: 0, duplicateSource: true };
        }

        const candidates = await tx.$queryRaw<SimilarFact[]>(Prisma.sql`
          SELECT "id", "value", "graphNodeId"
          FROM "MemoryFact"
          WHERE "subjectKey" = ${subjectKey} AND "propertyKey" = ${input.propertyKey}
            AND "contextKey" IS NOT DISTINCT FROM ${contextKey}
            AND "archivedAt" IS NULL AND "status" <> 'ARCHIVED'
          ORDER BY similarity(lower("value"), lower(${input.value})) DESC
          LIMIT 20
        `);
        const duplicate = candidates.find(item => normalizeFactValue(item.value) === normalizeFactValue(input.value));
        if (duplicate) {
          if (!duplicate.graphNodeId && input.graphNodeId) {
            await tx.memoryFact.update({ where: { id: duplicate.id }, data: { graphNodeId: input.graphNodeId } });
          }
          await tx.memoryEvent.create({
            data: {
              factId: duplicate.id, eventType: "source_added", actor: "IMPORT",
              sourceType, sourceId: input.sourceId, metadata: { ...eventMetadata, duplicateMatch: true },
            },
          });
          return { created: false, mergedInto: duplicate.id, contradictionCount: 0, duplicateSource: false };
        }

        const fact = await tx.memoryFact.create({
          data: {
            subjectKey, propertyKey: input.propertyKey, value: input.value,
            contextKey, sourceType, sourceId: input.sourceId, sourceAuthor,
            sourceMessageIndex: input.sourceMessageIndex, evidenceExcerpt, sourceTitle: input.sourceTitle,
            graphNodeId: input.graphNodeId || null,
            confidence: input.confidence, status: "PROPOSED",
            observedAt: new Date(), validFrom: null, confirmedAt: null, lastVerifiedAt: null,
          },
        });
        await tx.memoryEvent.create({
          data: {
            factId: fact.id, eventType: "created", actor: "IMPORT", sourceType, sourceId: input.sourceId,
            nextState: { status: "PROPOSED", validFrom: null, value: input.value },
            metadata: eventMetadata,
          },
        });

        const previous = await tx.memoryFact.findMany({
          where: {
            subjectKey, propertyKey: input.propertyKey, contextKey, id: { not: fact.id },
            validTo: null, archivedAt: null, status: { not: "ARCHIVED" },
          },
          select: { id: true, subjectKey: true, propertyKey: true, value: true, contextKey: true, validFrom: true, validTo: true },
        });
        let contradictionCount = 0;
        for (const oldFact of previous) {
          if (!detectPropertyContradiction(oldFact, fact)) continue;
          const existing = await tx.contradiction.findFirst({
            where: { OR: [{ factAId: oldFact.id, factBId: fact.id }, { factAId: fact.id, factBId: oldFact.id }] },
            select: { id: true },
          });
          if (existing) continue;
          const contradiction = await tx.contradiction.create({
            data: { subjectKey, propertyKey: input.propertyKey, contextKey, factAId: oldFact.id, factBId: fact.id, status: "OPEN" },
          });
          await tx.memoryEvent.create({
            data: {
              factId: oldFact.id, eventType: "contradicted", actor: "SYSTEM",
              metadata: { contradictionId: contradiction.id, conflictingFactId: fact.id },
            },
          });
          contradictionCount++;
        }
        return { created: true, factId: fact.id, contradictionCount };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      const retryable = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
      if (!retryable || attempt === 1) throw error;
    }
  }
  throw new Error("Temporal memory ingestion did not complete.");
}
