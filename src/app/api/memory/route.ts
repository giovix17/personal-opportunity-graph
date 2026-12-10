import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { categoryForPersonalNodeType, evidenceIsGrounded, extractUserMessageList, isReviewablePersonalNodeType, PERSONAL_NODE_TYPE_CATEGORIES, scoreMemoryCandidate } from "@/lib/memory-quality";
import { getMemoryFreshness, readTemporalMemory, writeTemporalMemory } from "@/lib/temporal-memory";

export const dynamic = "force-dynamic";
const decisionSchema = z.object({
  nodeId: z.string().min(1),
  decision: z.enum(["confirm", "reject", "reconfirm"]),
});

const PAGE_SIZE = 6;

function readEvidence(description: string | null) {
  return description?.split("\n").find(line => line.toLowerCase().includes("evidenza user:"))?.replace(/^.*?evidenza user:\s*/i, "").trim() || "";
}

function readSourceMessageIndex(description: string | null) {
  const match = description?.match(/indice messaggio user:\s*(\d+)/i);
  return match ? Number(match[1]) : null;
}

function readConfidence(description: string | null) {
  const match = description?.match(/confidenza ai:\s*(high|medium|low)/i);
  return match?.[1]?.toLowerCase();
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const offsetValue = Number(searchParams.get("offset") || 0);
    const offset = Number.isFinite(offsetValue) ? Math.max(0, Math.min(10000, Math.floor(offsetValue))) : 0;
    const includeLowQuality = searchParams.get("includeLowQuality") === "true";
    const candidates = await db.graphNode.findMany({
      where: { confidence: { in: ["HYPOTHESIS", "DECLARED"] }, type: { in: Object.keys(PERSONAL_NODE_TYPE_CATEGORIES) } },
      orderBy: { updatedAt: "desc" },
      take: 500,
      select: { id: true, type: true, label: true, description: true, source: true, confidence: true, createdAt: true, updatedAt: true },
    });

    const archiveNoteIds = [...new Set(candidates
      .map(item => item.source?.match(/^chatgpt-archive:(.+)$/)?.[1])
      .filter((id): id is string => Boolean(id)))];
    const sourceNotes = archiveNoteIds.length
      ? await db.note.findMany({
          where: { id: { in: archiveNoteIds }, tags: { contains: "#chatgpt-archive" } },
          select: { id: true, title: true },
        })
      : [];
    const sourceTitleById = new Map(sourceNotes.map(note => [note.id, note.title]));

    const enriched = candidates.map(item => {
      const evidence = readEvidence(item.description);
      const archiveSourceMatch = item.source?.match(/^chatgpt-archive:(.+)$/);
      const isArchiveDerived = Boolean(archiveSourceMatch);
      const confidence = readConfidence(item.description);
      const quality = scoreMemoryCandidate({
        category: categoryForPersonalNodeType(item.type),
        statement: item.label,
        evidence,
        confidence,
      });
      const temporalMeta = readTemporalMemory(item.description);
      const freshness = getMemoryFreshness(item.createdAt, temporalMeta);
      return {
        ...item,
        evidence,
        sourceMessageIndex: readSourceMessageIndex(item.description),
        sourceTitle: archiveSourceMatch ? sourceTitleById.get(archiveSourceMatch[1]) ?? null : null,
        isArchiveDerived,
        qualityScore: isArchiveDerived ? quality.score : 100,
        qualityReasons: isArchiveDerived ? quality.reasons : [],
        qualityBand: !isArchiveDerived ? "review" : quality.score >= 78 ? "strong" : quality.score >= 62 ? "moderate" : "weak",
        freshness: freshness.freshness,
        ageDays: freshness.ageDays,
        lastReviewedAt: freshness.lastReviewedAt,
        reviewCount: freshness.reviewCount,
      };
    });

    const visible = includeLowQuality ? enriched : enriched.filter(item => !item.isArchiveDerived || item.qualityScore >= 62);
    const items = visible.slice(offset, offset + PAGE_SIZE);
    const hiddenLowQuality = enriched.filter(item => item.isArchiveDerived && item.qualityScore < 62).length;
    return NextResponse.json({
      items,
      total: visible.length,
      hiddenLowQuality,
      hasMore: offset + items.length < visible.length,
      includeLowQuality,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Memory review load failed:", error);
    return NextResponse.json({ error: "La revisione della memoria non è al momento disponibile." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const parsed = decisionSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Decisione o elemento non validi." }, { status: 400 });
    const { nodeId, decision } = parsed.data;
    const existing = await db.graphNode.findUnique({ where: { id: nodeId }, select: { id: true, type: true, label: true, source: true, confidence: true, description: true, createdAt: true } });
    if (!existing) return NextResponse.json({ error: "Elemento non trovato." }, { status: 404 });
    if (!isReviewablePersonalNodeType(existing.type)) {
      return NextResponse.json({ error: "Questo elemento appartiene alla base di conoscenza e non può diventare una memoria personale." }, { status: 409 });
    }

    if (decision === "reconfirm") {
      if (existing.confidence !== "DECLARED") return NextResponse.json({ error: "Solo le informazioni confermate possono essere riconfermate." }, { status: 409 });
      const now = new Date();
      const nowIso = now.toISOString();
      const previous = readTemporalMemory(existing.description);
      const updated = await db.$transaction(async tx => {
        const changed = await tx.graphNode.updateMany({
          where: { id: nodeId, confidence: "DECLARED" },
          data: { description: writeTemporalMemory(existing.description, { confirmedAt: previous.confirmedAt || nowIso, lastReviewedAt: nowIso, reviewCount: (previous.reviewCount || 0) + 1 }) },
        });
        if (changed.count !== 1) return false;
        const facts = await tx.memoryFact.findMany({
          where: { graphNodeId: nodeId, status: "CONFIRMED", archivedAt: null, supersededById: null },
          select: { id: true },
        });
        if (facts.length) {
          await tx.memoryFact.updateMany({ where: { graphNodeId: nodeId, status: "CONFIRMED", archivedAt: null }, data: { lastVerifiedAt: now } });
          await tx.memoryEvent.createMany({
            data: facts.map(fact => ({
              factId: fact.id, eventType: "RECONFIRMED", actor: "USER",
              previousState: { lastVerifiedAt: null }, nextState: { lastVerifiedAt: nowIso },
              metadata: { graphNodeId: nodeId },
            })),
          });
        }
        return true;
      });
      if (!updated) return NextResponse.json({ error: "L'informazione è stata modificata da un'altra operazione. Aggiorna la pagina." }, { status: 409 });
      return NextResponse.json({ ok: true, item: { id: nodeId, confidence: "DECLARED" } });
    }

    if (existing.confidence !== "HYPOTHESIS") return NextResponse.json({ error: "Questo elemento è già stato revisionato." }, { status: 409 });
    const now = new Date();
    const nowIso = now.toISOString();
    if (decision === "reject") {
      const rejected = await db.graphNode.updateMany({
        where: { id: nodeId, confidence: "HYPOTHESIS" },
        data: { confidence: "REJECTED", description: [existing.description, "Respinto dall'utente durante la revisione della memoria."].filter(Boolean).join("\n\n").slice(0, 2000) },
      });
      if (rejected.count !== 1) return NextResponse.json({ error: "L'informazione è stata modificata da un'altra operazione. Aggiorna la pagina." }, { status: 409 });
      return NextResponse.json({ ok: true, item: { id: nodeId, confidence: "REJECTED" } });
    }

    const evidence = readEvidence(existing.description);
    const confidenceLabel = readConfidence(existing.description);
    const confidence = confidenceLabel === "high" ? 0.9 : confidenceLabel === "medium" ? 0.7 : confidenceLabel === "low" ? 0.4 : 0.75;
    const sourceType = existing.source?.startsWith("chatgpt-archive:") ? "CHATGPT_ARCHIVE" : "GRAPH_NODE";
    const description = [existing.description, "Confermato dall'utente durante la revisione della memoria."].filter(Boolean).join("\n\n");
    const archiveMatch = existing.source?.match(/^chatgpt-archive:(.+)$/);
    const sourceMessageIndex = readSourceMessageIndex(existing.description);
    const updated = await db.$transaction(async tx => {
      let verifiedSourceTitle = existing.label;
      if (sourceType === "CHATGPT_ARCHIVE") {
        if (!archiveMatch || !evidence || sourceMessageIndex === null || !Number.isInteger(sourceMessageIndex)) {
          return { kind: "invalid-evidence" as const };
        }
        const sourceNote = await tx.note.findUnique({
          where: { id: archiveMatch[1] },
          select: { id: true, title: true, content: true, tags: true },
        });
        if (!sourceNote || !sourceNote.tags.includes("#chatgpt-archive")) {
          return { kind: "invalid-evidence" as const };
        }
        const userMessages = extractUserMessageList(sourceNote.content);
        const sourceMessage = userMessages[sourceMessageIndex];
        if (!sourceMessage || !evidenceIsGrounded(sourceMessage, evidence)) {
          return { kind: "invalid-evidence" as const };
        }
        verifiedSourceTitle = sourceNote.title;
      }

      const changed = await tx.graphNode.updateMany({
        where: { id: nodeId, confidence: "HYPOTHESIS" },
        data: {
          confidence: "DECLARED",
          description: writeTemporalMemory(description, { confirmedAt: nowIso, lastReviewedAt: nowIso, reviewCount: 1 }),
        },
      });
      if (changed.count !== 1) return { kind: "conflict" as const };
      const fact = await tx.memoryFact.create({
        data: {
          subjectKey: "user",
          propertyKey: categoryForPersonalNodeType(existing.type),
          value: existing.label,
          observedAt: existing.createdAt,
          confirmedAt: now,
          lastVerifiedAt: now,
          sourceType,
          sourceId: sourceType === "CHATGPT_ARCHIVE" ? archiveMatch![1] : (existing.source || nodeId),
          sourceTitle: verifiedSourceTitle,
          sourceAuthor: "USER",
          sourceMessageIndex: sourceType === "CHATGPT_ARCHIVE" ? sourceMessageIndex : null,
          evidenceExcerpt: evidence || null,
          confidence,
          status: "CONFIRMED",
          graphNodeId: nodeId,
        },
        select: { id: true, value: true },
      });
      await tx.memoryEvent.create({
        data: {
          factId: fact.id,
          eventType: "CONFIRMED",
          actor: "USER",
          sourceType,
          sourceId: sourceType === "CHATGPT_ARCHIVE" ? archiveMatch![1] : (existing.source || nodeId),
          previousState: { status: "PROPOSED" },
          nextState: { status: "CONFIRMED", value: existing.label, confidence },
          metadata: { graphNodeId: nodeId, evidenceCaptured: Boolean(evidence), sourceMessageIndex },
        },
      });
      return { kind: "created" as const, fact };
    });
    if (updated.kind === "invalid-evidence") {
      return NextResponse.json({ error: "La citazione non è più verificabile nel singolo messaggio originale dell'utente. La memoria non è stata confermata." }, { status: 409 });
    }
    if (updated.kind === "conflict") {
      return NextResponse.json({ error: "L'informazione è stata modificata da un'altra operazione. Aggiorna la pagina." }, { status: 409 });
    }
    return NextResponse.json({ ok: true, item: { id: nodeId, confidence: "DECLARED" }, factId: updated.fact.id });
  } catch (error) {
    console.error("Memory review decision failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la decisione." }, { status: 500 });
  }
}
