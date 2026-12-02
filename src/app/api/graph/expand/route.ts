import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST(req: Request) {
  try {
    const { nodeId, nodeLabel } = await req.json();
    
    const prompt = `Sei un generatore di idee. L'utente ha un nodo concettuale chiamato "${nodeLabel}". Genera 3 nuovi concetti (interessi, competenze o progetti) che siano collegati in modo creativo o logico a questo nodo.
Rispondi in JSON:
{
  "nodes": [
    { "type": "INTEREST", "label": "Nuovo Concetto 1" },
    { "type": "SKILL", "label": "Nuovo Concetto 2" },
    { "type": "PROJECT", "label": "Nuovo Concetto 3" }
  ]
}`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    
    const parsed = JSON.parse(completion.choices[0].message.content || "{}");
    const newNodes = parsed.nodes || [];
    
    for (const n of newNodes) {
      const created = await db.graphNode.create({
        data: { type: n.type, label: n.label, source: "ai:expand", confidence: "HYPOTHESIS" }
      });
      await db.graphEdge.create({
        data: { sourceId: nodeId, targetId: created.id, type: "CONNECTS_TO", motivation: "Generato da AI Expansion", relevance: 0.8, approved: true }
      });
    }
    
    return NextResponse.json({ ok: true, count: newNodes.length });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}