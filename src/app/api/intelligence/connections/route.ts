import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const generateSchema = z.object({ limit: z.number().int().min(1).max(8).optional().default(5) });
const decisionSchema = z.object({ id: z.string().min(1), approved: z.boolean() });
const TRUSTED_CONFIDENCE = ["DECLARED", "VERIFIED", "MANUAL"];

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await db.graphEdge.findMany({
      where: { approved: false, source: { confidence: { in: TRUSTED_CONFIDENCE } }, target: { confidence: { in: TRUSTED_CONFIDENCE } } },
      include: { source: { select: { id: true, type: true, label: true } }, target: { select: { id: true, type: true, label: true } } },
      orderBy: [{ relevance: "desc" }, { createdAt: "desc" }],
      take: 30,
    });
    return NextResponse.json({ items });
  } catch (error) {
    console.error("Suggested connections load failed:", error);
    return NextResponse.json({ error: "Connessioni suggerite non disponibili.", items: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const parsed = generateSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
    const [nodes, existing] = await Promise.all([
      db.graphNode.findMany({ where: { confidence: { in: TRUSTED_CONFIDENCE } }, orderBy: { updatedAt: "desc" }, take: 60 }),
      db.graphEdge.findMany({ select: { sourceId: true, targetId: true, type: true } }),
    ]);
    if (nodes.length < 2) return NextResponse.json({ items: [], message: "Aggiungi almeno due elementi al grafo." });
    const existingKeys = new Set(existing.map(edge => edge.sourceId + "|" + edge.targetId + "|" + edge.type));
    const context = nodes.map(node => ({ id: node.id, type: node.type, label: node.label, description: node.description || "" }));
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un curatore di knowledge graph. Proponi collegamenti solo quando esiste una relazione plausibile e spiegabile tra due elementi. Non inventare elementi né ID. Evita relazioni ovvie o forzate. Restituisci JSON {\"connections\":[{\"sourceId\":\"id\",\"targetId\":\"id\",\"type\":\"RELATES_TO\",\"motivation\":\"spiegazione concreta\",\"relevance\":0.7}]}. relevance tra 0 e 1. Massimo 8." },
        { role: "user", content: JSON.stringify({ nodes: context, limit: parsed.data.limit }) },
      ],
    }));
    const raw = JSON.parse(completion.choices?.[0]?.message?.content || "{}");
    const schema = z.object({ connections: z.array(z.object({
      sourceId: z.string(), targetId: z.string(), type: z.string().trim().min(2).max(40).default("RELATES_TO"),
      motivation: z.string().trim().min(12).max(500), relevance: z.number().min(0).max(1),
    })).max(8) });
    const validated = schema.safeParse(raw);
    if (!validated.success) return NextResponse.json({ error: "Le relazioni generate non sono risultate sufficientemente affidabili." }, { status: 502 });
    const nodeIds = new Set(nodes.map(node => node.id));
    const candidates = validated.data.connections.filter(edge =>
      edge.sourceId !== edge.targetId && nodeIds.has(edge.sourceId) && nodeIds.has(edge.targetId) &&
      !existingKeys.has(edge.sourceId + "|" + edge.targetId + "|" + edge.type)
    ).slice(0, parsed.data.limit);
    if (candidates.length) {
      await db.graphEdge.createMany({
        data: candidates.map(edge => ({ ...edge, confidence: "AI_SUGGESTED", approved: false })),
        skipDuplicates: true,
      });
    }
    const items = await db.graphEdge.findMany({
      where: { approved: false, confidence: "AI_SUGGESTED", source: { confidence: { in: TRUSTED_CONFIDENCE } }, target: { confidence: { in: TRUSTED_CONFIDENCE } } },
      include: { source: { select: { id: true, type: true, label: true } }, target: { select: { id: true, type: true, label: true } } },
      orderBy: [{ relevance: "desc" }, { createdAt: "desc" }],
      take: 30,
    });
    return NextResponse.json({ items, created: candidates.length, message: candidates.length ? "Nuove connessioni proposte. Conferma solo quelle che rappresentano davvero il tuo modo di pensare." : "Non sono emerse nuove connessioni sufficientemente solide." });
  } catch (error) {
    console.error("Connection suggestions failed:", error);
    return NextResponse.json({ error: "Non è stato possibile generare connessioni." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = decisionSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Decisione non valida." }, { status: 400 });
    await db.graphEdge.update({ where: { id: parsed.data.id }, data: { approved: parsed.data.approved } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Connection decision failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare la connessione." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const parsed = z.object({ id: z.string().min(1) }).safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Connessione non valida." }, { status: 400 });
    await db.graphEdge.delete({ where: { id: parsed.data.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Connection suggestion removal failed:", error);
    return NextResponse.json({ error: "Non è stato possibile rimuovere la connessione." }, { status: 500 });
  }
}
