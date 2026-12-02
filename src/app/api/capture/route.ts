import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";

export async function POST(req: Request) {
  try {
    const { text } = await req.json();
    if (!text || text.length < 5) return NextResponse.json({ items: [] });
    const prompt = `Analizza il testo ed estrai massimo 10 elementi stabili per un profilo personale.
Rispondi ESCLUSIVAMENTE con un oggetto JSON valido con questa struttura esatta:
{
  "items": [
    { "type": "INTEREST", "label": "string", "description": "string", "reasoning": "string", "confidence": "HYPOTHESIS" }
  ]
}
NON estrarre domande occasionali. Distingui curiosita (HYPOTHESIS) da interesse dichiarato (DECLARED). Se ambiguo, non estrarre.`;

    const completion = await openai.chat.completions.create({
      model: "gemini-3.5-flash-lite", response_format: { type: "json_object" },
      messages: [ { role: "system", content: prompt }, { role: "user", content: text.slice(0, 15000) } ],
    });
    const parsed = JSON.parse(completion.choices[0].message.content || "{}");
    const existing = await db.graphNode.findMany({ select: { label: true } });
    const labels = new Set(existing.map(n => n.label.toLowerCase()));
    const items = (parsed.items || []).filter((it: any) => !labels.has(it.label.toLowerCase()));
    return NextResponse.json({ items });
  } catch (e: any) { 
    console.error("ERRORE CAPTURE AI:", e); // <--- Aggiunto per vedere l'errore nel terminale
    return NextResponse.json({ error: e.message }, { status: 500 }); 
  }
}
