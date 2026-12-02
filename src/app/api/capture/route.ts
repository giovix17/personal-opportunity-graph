import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";

export async function POST(req: Request) {
  try {
    const { text, imageBase64 } = await req.json();
    if (!text && !imageBase64) return NextResponse.json({ items: [] });

    const content: any[] = [{ type: "text", text: `Analizza questo input ed estrai massimo 10 elementi stabili (INTEREST, SKILL, KNOWLEDGE, PROBLEM, PROJECT, GOAL).
Rispondi ESCLUSIVAMENTE in JSON: {"items": [{"type": "INTEREST", "label": "string", "description": "string", "reasoning": "string", "confidence": "HYPOTHESIS"}]}.
Se c'è un'immagine, leggi il testo e interpreta i concetti visivi. Testo fornito: ${text || "Nessun testo"}` }];
    
    if (imageBase64) {
      content.push({ type: "image_url", image_url: { url: imageBase64 } });
    }

    const completion = await openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content }],
    });
    
    const parsed = JSON.parse(completion.choices[0].message.content || "{}");
    const existing = await db.graphNode.findMany({ select: { label: true } });
    const labels = new Set(existing.map(n => n.label.toLowerCase()));
    const items = (parsed.items || []).filter((it: any) => !labels.has(it.label.toLowerCase()));
    
    return NextResponse.json({ items });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}