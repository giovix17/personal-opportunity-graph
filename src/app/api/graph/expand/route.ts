import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const resultSchema = z.object({
  nodes: z.array(z.object({
    type: z.enum(["INTEREST", "SKILL", "KNOWLEDGE", "PROBLEM", "PROJECT", "GOAL", "CURIOSITY"]),
    label: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).default(""),
    motivation: z.string().trim().max(300).default("Collegamento suggerito dall'AI"),
  })).max(3),
});

const requestSchema = z.object({ nodeId: z.string().min(1) });

export async function POST(req: Request) {
  try {
    const input = requestSchema.safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Nodo di partenza non valido." }, { status: 400 });
    const source = await db.graphNode.findUnique({ where: { id: input.data.nodeId } });
    if (!source) return NextResponse.json({ error: "Nodo non trovato." }, { status: 404 });
    if (source.confidence === "REJECTED") return NextResponse.json({ error: "Questo elemento è stato escluso dalla memoria attiva." }, { status: 409 });

    const related = await db.graphEdge.findMany({
      where: { OR: [{ sourceId: source.id }, { targetId: source.id }], source: { confidence: { not: "REJECTED" } }, target: { confidence: { not: "REJECTED" } } },
      include: { source: true, target: true },
      take: 12,
    });
    const context = related.map(e => `${e.source.label} — ${e.type} — ${e.target.label}`).join("\n");
    const prompt = `Partendo dal nodo "${source.label}" (${source.type}) e dalla descrizione "${source.description || ""}", proponi massimo 3 nodi nuovi e specifici che estendano il grafo in modo utile. Non ripetere concetti già presenti. Scegli categorie coerenti. La motivazione deve spiegare il collegamento. Restituisci JSON: {"nodes":[{"type":"SKILL","label":"Nome","description":"Descrizione concreta","motivation":"Perché è collegato"}]}.`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }, { role: "user", content: `Relazioni già presenti:\n${context || "Nessuna"}` }],
    }));
    const parsed = resultSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!parsed.success) throw new Error("Formato della risposta AI non valido.");

    const existing = await db.graphNode.findMany({ where: { confidence: { not: "REJECTED" } }, select: { label: true } });
    const labels = new Set(existing.map(n => n.label.toLowerCase()));
    const suggestions = parsed.data.nodes.filter(n => !labels.has(n.label.toLowerCase()));
    const created = await db.$transaction(async tx => {
      const result = [];
      for (const item of suggestions) {
        const node = await tx.graphNode.create({
          data: { type: item.type, label: item.label, description: item.description || null, source: "ai:expand", confidence: "HYPOTHESIS" },
        });
        await tx.graphEdge.create({
          data: { sourceId: source.id, targetId: node.id, type: "CONNECTS_TO", motivation: item.motivation, relevance: 0.75, confidence: "AI_SUGGESTED", approved: false },
        });
        result.push(node);
      }
      return result;
    });
    return NextResponse.json({ ok: true, count: created.length, nodes: created });
  } catch (error) {
    console.error("Graph expansion failed:", error);
    return NextResponse.json({ error: "Non è stato possibile espandere il nodo. Riprova tra poco." }, { status: 500 });
  }
}
