import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { detectPropertyContradiction } from "@/lib/memory-facts";
import { findGroundedUserEvidence } from "@/lib/memory-quality";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const statuses = ["PROPOSED", "CONFIRMED", "SUPERSEDED", "ARCHIVED"] as const;
const schema = z.object({
  subjectKey: z.string().trim().min(1).max(120),
  propertyKey: z.string().trim().min(2).max(160).regex(/^[a-zA-Z0-9._-]+$/),
  value: z.string().trim().min(1).max(2000),
  contextKey: z.string().trim().max(160).nullable().optional(),
  sourceType: z.enum(["USER", "MANUAL", "CHATGPT_ARCHIVE"]).default("USER"),
  sourceId: z.string().trim().max(200).nullable().optional(),
  evidenceExcerpt: z.string().trim().min(1).max(400).optional(),
  sourceMessageIndex: z.number().int().min(0).max(10000).optional(),
  confidence: z.number().min(0).max(1).default(0.7),
  duplicateAction: z.enum(["variant", "merge"]).optional(),
  relatedFactId: z.string().optional(),
});
type DuplicateRow = { id: string; value: string; lexicalSimilarity: number };

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const take = Math.max(1, Math.min(100, Number(searchParams.get("take") || 50)));
    const status = searchParams.get("status");
    if (status && !statuses.includes(status as typeof statuses[number])) {
      return NextResponse.json({ error: "Filtro di stato non valido." }, { status: 400 });
    }
    const where = {
      ...(status ? { status } : {}),
      ...(status === "ARCHIVED" ? {} : { archivedAt: null }),
    };
    const cursor = searchParams.get("cursor") || undefined;
    const [facts, total] = await Promise.all([
      db.memoryFact.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: { relationsFrom: true, relationsTo: true },
      }),
      db.memoryFact.count({ where }),
    ]);
    const sourceIds = [...new Set(facts.filter(fact => fact.sourceType === "CHATGPT_ARCHIVE" && fact.sourceId).map(fact => fact.sourceId as string))];
    const notes = sourceIds.length
      ? await db.note.findMany({ where: { id: { in: sourceIds } }, select: { id: true, title: true } })
      : [];
    const titles = new Map(notes.map(note => [note.id, note.title]));
    const items = facts.map(fact => ({ ...fact, sourceNoteTitle: fact.sourceTitle || (fact.sourceId ? titles.get(fact.sourceId) || null : null) }));
    return NextResponse.json({
      facts: items,
      total,
      nextCursor: facts.length === take ? facts[facts.length - 1]?.id ?? null : null,
      meta: { evidenceFieldsAvailable: true, aiProviderCalls: 0 },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Memory facts load failed:", error);
    return NextResponse.json({ error: "Memoria temporale non disponibile. Verifica che la migrazione sia stata applicata." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Fatto non valido.", details: parsed.error.flatten() }, { status: 400 });
    const input = parsed.data;
    const contextKey = input.contextKey || null;
    const sourceId = input.sourceId || null;
    let sourceAuthor = "USER";
    let sourceTitle: string | null = null;
    let sourceMessageIndex: number | null = null;
    let evidenceExcerpt = (input.evidenceExcerpt || input.value).trim().slice(0, 400);

    if (input.sourceType === "CHATGPT_ARCHIVE") {
      if (!sourceId || input.sourceMessageIndex === undefined || !input.evidenceExcerpt) {
        return NextResponse.json({ error: "Per una fonte d'archivio servono ID della conversazione, messaggio USER ed estratto letterale." }, { status: 400 });
      }
      const note = await db.note.findUnique({ where: { id: sourceId }, select: { id: true, title: true, content: true, tags: true } });
      if (!note || !note.tags.includes("#chatgpt-archive")) return NextResponse.json({ error: "La fonte archivio non è disponibile." }, { status: 404 });
      sourceTitle = note.title;
      const grounded = findGroundedUserEvidence(note.content, input.evidenceExcerpt);
      if (!grounded || grounded.sourceMessageIndex !== input.sourceMessageIndex) {
        return NextResponse.json({ error: "L'estratto non corrisponde al messaggio USER indicato." }, { status: 400 });
      }
      evidenceExcerpt = grounded.evidenceExcerpt;
      sourceMessageIndex = grounded.sourceMessageIndex;
    } else if (input.sourceMessageIndex !== undefined) {
      return NextResponse.json({ error: "L'indice del messaggio è ammesso soltanto per fonti ChatGPT archiviate." }, { status: 400 });
    }

    const candidates = await db.$queryRaw<DuplicateRow[]>(Prisma.sql`
      SELECT "id", "value",
        similarity(lower("value"), lower(${input.value}))::float8 AS "lexicalSimilarity"
      FROM "MemoryFact"
      WHERE "subjectKey" = ${input.subjectKey}
        AND "propertyKey" = ${input.propertyKey}
        AND "contextKey" IS NOT DISTINCT FROM ${contextKey}
        AND "archivedAt" IS NULL
        AND "status" <> 'ARCHIVED'
      ORDER BY similarity(lower("value"), lower(${input.value})) DESC
      LIMIT 5
    `);
    const duplicates = candidates.filter(item => item.lexicalSimilarity >= 0.68);
    if (duplicates.length && !input.duplicateAction) {
      return NextResponse.json({
        requiresDecision: true,
        duplicateCandidates: duplicates.map(item => ({ id: item.id, value: item.value, lexicalSimilarity: Number(item.lexicalSimilarity.toFixed(3)) })),
        message: "Sono già presenti informazioni simili. Scegli se collegare questa informazione come variante o aggiungere la nuova fonte al fatto esistente.",
      });
    }

    const actor = input.sourceType === "CHATGPT_ARCHIVE" ? "IMPORT" : "USER";
    const sourceMetadata = { sourceAuthor, sourceMessageIndex, evidenceExcerpt, sourceTitle, contextKey };
    if (duplicates.length && input.duplicateAction) {
      const selected = duplicates.find(item => item.id === input.relatedFactId);
      if (!selected) return NextResponse.json({ error: "Seleziona uno dei fatti simili proposti." }, { status: 400 });
      if (input.duplicateAction === "merge") {
        const event = await db.memoryEvent.create({
          data: {
            factId: selected.id, eventType: "source_added", actor,
            sourceType: input.sourceType, sourceId,
            metadata: { submittedValue: input.value, confidence: input.confidence, ...sourceMetadata },
          },
        });
        return NextResponse.json({ mergedInto: selected.id, eventId: event.id, created: false }, { headers: { "Cache-Control": "no-store" } });
      }
      const result = await db.$transaction(async tx => {
        const created = await tx.memoryFact.create({
          data: {
            subjectKey: input.subjectKey, propertyKey: input.propertyKey, value: input.value,
            contextKey, sourceType: input.sourceType, sourceId, sourceTitle, sourceAuthor, sourceMessageIndex, evidenceExcerpt,
            confidence: input.confidence, status: "PROPOSED", validFrom: null, observedAt: new Date(),
          },
        });
        await tx.memoryRelation.create({
          data: { sourceFactId: created.id, targetFactId: selected.id, relationType: "VARIANT_OF" },
        });
        await tx.memoryEvent.create({
          data: {
            factId: created.id, eventType: "created", actor, sourceType: input.sourceType, sourceId,
            nextState: { value: input.value, status: "PROPOSED" }, metadata: sourceMetadata,
          },
        });
        return created;
      });
      return NextResponse.json({ fact: result, linkedAs: "VARIANT_OF" }, { status: 201, headers: { "Cache-Control": "no-store" } });
    }

    const result = await db.$transaction(async tx => {
      const fact = await tx.memoryFact.create({
        data: {
          subjectKey: input.subjectKey, propertyKey: input.propertyKey, value: input.value,
          contextKey, sourceType: input.sourceType, sourceId, sourceAuthor, sourceMessageIndex, evidenceExcerpt,
          confidence: input.confidence, status: "PROPOSED", validFrom: null, observedAt: new Date(),
        },
      });
      await tx.memoryEvent.create({
        data: {
          factId: fact.id, eventType: "created", actor, sourceType: input.sourceType, sourceId,
          nextState: { value: input.value, status: "PROPOSED", validFrom: null }, metadata: sourceMetadata,
        },
      });
      const previousFacts = await tx.memoryFact.findMany({
        where: {
          subjectKey: input.subjectKey, propertyKey: input.propertyKey, contextKey,
          id: { not: fact.id }, validTo: null, archivedAt: null, status: { not: "ARCHIVED" },
        },
        select: { id: true, subjectKey: true, propertyKey: true, value: true, contextKey: true, validFrom: true, validTo: true },
      });
      let contradictionCount = 0;
      for (const previous of previousFacts) {
        if (!detectPropertyContradiction(previous, fact)) continue;
        const contradiction = await tx.contradiction.findFirst({
          where: { OR: [{ factAId: previous.id, factBId: fact.id }, { factAId: fact.id, factBId: previous.id }] },
          select: { id: true },
        });
        if (contradiction) continue;
        const created = await tx.contradiction.create({
          data: { subjectKey: input.subjectKey, propertyKey: input.propertyKey, contextKey, factAId: previous.id, factBId: fact.id, status: "OPEN" },
        });
        await tx.memoryEvent.create({
          data: { factId: previous.id, eventType: "contradicted", actor: "SYSTEM", metadata: { contradictionId: created.id, conflictingFactId: fact.id } },
        });
        contradictionCount++;
      }
      return { fact, contradictionCount };
    });
    return NextResponse.json({ ...result, lexicalDeduplication: true, semanticDeduplication: false, aiProviderCalls: 0 }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Memory fact create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile registrare il fatto. La memoria esistente non è stata modificata." }, { status: 500 });
  }
}
