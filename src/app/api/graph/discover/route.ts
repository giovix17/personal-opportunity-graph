import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST() {
  try {
    const nodes = await db.graphNode.findMany({ take: 15 });
    if (nodes.length < 2) return NextResponse.json({ error: "Servono almeno 2 nodi" });
    const ctx = nodes.map(n => `[${n.id}] (${n.type}) ${n.label}`).join("\n");
    
    const prompt = `Sei un analista di conoscenza. Trova massimo 5 connessioni non ovvie tra i nodi.
Rispondi ESCLUSIVAMENTE con un oggetto JSON valido con questa struttura esatta:
{
  "connections": [
    { "sourceNodeId": "string", "targetNodeId": "string", "type": "CONNECTS_TO", "motivation": "string", "relevance": 0.8 }
  ]
}
Se non trovi connessioni valide, restituisci un array vuoto.`;

    // Usa la funzione withRetry per gestire i 503 transitori
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [ { role: "system", content: prompt }, { role: "user", content: ctx } ],
    }));

    const parsed = JSON.parse(completion.choices[0].message.content || "{}");
    const valid = (parsed.connections || []).filter((c: any) => nodes.some(n => n.id === c.sourceNodeId) && nodes.some(n => n.id === c.targetNodeId));
    for (const c of valid) {
      await db.graphEdge.upsert({
        where: { sourceId_targetId_type: { sourceId: c.sourceNodeId, targetId: c.targetNodeId, type: c.type } },
        update: {}, create: { sourceId: c.sourceNodeId, targetId: c.targetNodeId, type: c.type, motivation: c.motivation, relevance: c.relevance ?? 0.5, approved: false },
      });
    }
    return NextResponse.json({ added: valid.length });
  } catch (e: any) { 
    console.error("ERRORE DISCOVER:", e);
    return NextResponse.json({ error: e.message }, { status: 500 }); 
  }
}
