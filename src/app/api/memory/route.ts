import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { scoreMemoryCandidate } from "@/lib/memory-quality";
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

function readConfidence(description: string | null) {
  const match = description?.match(/confidenza ai:\s*(high|medium|low)/i);
  return match?.[1]?.toLowerCase();
}

function categoryForType(type: string) {
  const map: Record<string, string> = {
    INTEREST: "interest", SKILL: "skill", GOAL: "goal", PROJECT: "project",
    OPPORTUNITY: "opportunity", PROBLEM: "open_loop", CURIOSITY: "interest", KNOWLEDGE: "knowledge", IDEA: "idea",
    PROFILE: "profile", PREFERENCE: "preference", DECISION: "decision", OPEN_LOOP: "open_loop",
  };
  return map[type] || "profile";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const offsetValue = Number(searchParams.get("offset") || 0);
    const offset = Number.isFinite(offsetValue) ? Math.max(0, Math.min(10000, Math.floor(offsetValue))) : 0;
    const includeLowQuality = searchParams.get("includeLowQuality") === "true";
    const candidates = await db.graphNode.findMany({
      where: { confidence: { in: ["HYPOTHESIS", "DECLARED"] }, type: { notIn: ["KNOWLEDGE", "OPPORTUNITY"] }, memoryFacts: { none: { archivedAt: null } } },
      orderBy: { updatedAt: "desc" },
      take: 500,
      select: { id: true, type: true, label: true, description: true, source: true, confidence: true, createdAt: true, updatedAt: true },
    });

    const enriched = candidates.map(item => {
      const evidence = readEvidence(item.description);
      const isArchiveDerived = Boolean(item.source?.startsWith("chatgpt-archive:"));
      const confidence = readConfidence(item.description);
      const quality = scoreMemoryCandidate({
        category: categoryForType(item.type),
        statement: item.label,
        evidence,
        confidence,
      });
      const temporalMeta = readTemporalMemory(item.description);
      const freshness = getMemoryFreshness(item.createdAt, temporalMeta);
      return {
        ...item,
        evidence,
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
    const existing = await db.graphNode.findUnique({ where: { id: nodeId }, select: { id: true, confidence: true, description: true } });
    if (!existing) return NextResponse.json({ error: "Elemento non trovato." }, { status: 404 });
    const temporalFact = await db.memoryFact.findFirst({ where: { graphNodeId: nodeId, archivedAt: null }, select: { id: true } });
    if (temporalFact) return NextResponse.json({ error: "Questo elemento è gestito dalla memoria temporale: conferma o riconferma il fatto nel pannello dedicato." }, { status: 409 });

    if (decision === "reconfirm") {
      if (existing.confidence !== "DECLARED") return NextResponse.json({ error: "Solo le informazioni confermate possono essere riconfermate." }, { status: 409 });
      const now = new Date().toISOString();
      const previous = readTemporalMemory(existing.description);
      const updated = await db.graphNode.update({
        where: { id: nodeId },
        data: { description: writeTemporalMemory(existing.description, { confirmedAt: previous.confirmedAt || now, lastReviewedAt: now, reviewCount: (previous.reviewCount || 0) + 1 }) },
        select: { id: true, confidence: true },
      });
      return NextResponse.json({ ok: true, item: updated });
    }

    if (existing.confidence !== "HYPOTHESIS") return NextResponse.json({ error: "Questo elemento è già stato revisionato." }, { status: 409 });
    const now = new Date().toISOString();
    const marker = decision === "confirm"
      ? "Confermato dall'utente durante la revisione della memoria."
      : "Respinto dall'utente durante la revisione della memoria.";
    const description = [existing.description, marker].filter(Boolean).join("\n\n");
    const updated = await db.graphNode.update({
      where: { id: nodeId },
      data: {
        confidence: decision === "confirm" ? "DECLARED" : "REJECTED",
        description: decision === "confirm"
          ? writeTemporalMemory(description, { confirmedAt: now, lastReviewedAt: now, reviewCount: 1 })
          : description.slice(0, 2000),
      },
      select: { id: true, confidence: true },
    });
    return NextResponse.json({ ok: true, item: updated });
  } catch (error) {
    console.error("Memory review decision failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la decisione." }, { status: 500 });
  }
}
