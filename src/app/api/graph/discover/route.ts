import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const responseSchema = z.object({
  connections: z.array(z.object({
    sourceNodeId: z.string(),
    targetNodeId: z.string(),
    type: z.string().trim().min(1).max(40).default("CONNECTS_TO"),
    motivation: z.string().trim().min(8).max(500),
    relevance: z.number().min(0).max(1),
  })).max(5),
});

export async function POST() {
  try {
    const nodes = await db.graphNode.findMany({ where: { confidence: { not: "REJECTED" }, type: { not: "KNOWLEDGE" } }, take: 40, orderBy: { updatedAt: "desc" } });
    if (nodes.length < 2) return NextResponse.json({ error: "Aggiungi almeno due elementi al grafo." }, { status: 400 });
    const edges = await db.graphEdge.findMany({ where: { source: { confidence: { not: "REJECTED" }, type: { not: "KNOWLEDGE" } }, target: { confidence: { not: "REJECTED" }, type: { not: "KNOWLEDGE" } } }, select: { sourceId: true, targetId: true, type: true } });
    const existing = new Set(edges.map(e => `${e.sourceId}|${e.targetId}|${e.type}`));
    const context = nodes.map(n => `[${n.id}] (${n.type}) ${n.label}: ${n.description || "nessuna descrizione"}`).join("\n");

    const prompt = `Agisci come analista di knowledge graph. Trova fino a 5 relazioni realmente informative tra elementi diversi. Non inventare elementi o relazioni banali. Preferisci connessioni che producano un'ipotesi utile, una competenza trasferibile o una possibile applicazione. Evita coppie già collegate. Per ogni relazione spiega in una frase il nesso concreto. Restituisci SOLO JSON: {"connections":[{"sourceNodeId":"ID","targetNodeId":"ID","type":"CONNECTS_TO","motivation":"Motivazione concreta","relevance":0.8}]}. relevance è un numero tra 0 e 1.`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }, { role: "user", content: context }],
    }));
    const raw = JSON.parse(completion.choices?.[0]?.message?.content || "{}");
    const parsed = responseSchema.safeParse(raw);
    if (!parsed.success) throw new Error("La risposta AI non contiene connessioni valide.");

    const nodeIds = new Set(nodes.map(n => n.id));
    const valid = parsed.data.connections.filter(c =>
      c.sourceNodeId !== c.targetNodeId &&
      nodeIds.has(c.sourceNodeId) && nodeIds.has(c.targetNodeId) &&
      !existing.has(`${c.sourceNodeId}|${c.targetNodeId}|${c.type}`)
    );
    let added = 0;
    for (const c of valid) {
      await db.graphEdge.upsert({
        where: { sourceId_targetId_type: { sourceId: c.sourceNodeId, targetId: c.targetNodeId, type: c.type } },
        update: {},
        create: { sourceId: c.sourceNodeId, targetId: c.targetNodeId, type: c.type, motivation: c.motivation, relevance: c.relevance, confidence: "AI_SUGGESTED", approved: false },
      });
      added++;
    }
    return NextResponse.json({ added, suggestions: added, message: added ? "Nuove connessioni proposte: approvale dopo averle verificate." : "Non sono emerse nuove connessioni sufficientemente solide." });
  } catch (error) {
    console.error("Graph discovery failed:", error);
    return NextResponse.json({ error: "Non è stato possibile analizzare le connessioni. Riprova tra poco." }, { status: 500 });
  }
}
