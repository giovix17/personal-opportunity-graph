import { NextResponse } from "next/server";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST(req: Request) {
  try {
    const { goal, currentLevel } = await req.json();
    if (!goal) return NextResponse.json({ error: "Obiettivo richiesto" }, { status: 400 });

    const prompt = `Sei un mentore esperto. Crea un percorso di apprendimento pratico per raggiungere l'obiettivo: "${goal}".
Il livello attuale dell'utente è: ${currentLevel || 'principiante'}.
Rispondi ESCLUSIVAMENTE con un oggetto JSON valido con questa struttura:
{
  "path": [
    { "step": 1, "title": "Titolo", "description": "Cosa fare", "resources": ["Risorsa 1", "Risorsa 2"] }
  ]
}
Massimo 5 step. Privilegia il learning by doing.`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    const parsed = JSON.parse(completion.choices[0].message.content || "{}");
    return NextResponse.json({ path: parsed.path || [] });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}