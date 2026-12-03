import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST() {
  try {
    const nodes = await db.graphNode.findMany({ where: { confidence: { not: "REJECTED" }, type: { in: ["INTEREST", "SKILL", "GOAL", "PROJECT", "OPPORTUNITY", "PROBLEM", "CURIOSITY"] } } });
    const projects = await db.project.findMany();
    const notes = await db.note.findMany({ where: { AND: [{ tags: { not: { contains: "#chatgpt-archive" } } }, { tags: { not: { contains: "#chatgpt-insight" } } }] }, take: 20 });
    const opportunities = await db.opportunity.findMany();

    const context = `DATI UTENTE:
- Nodi nel grafo: ${nodes.length} (Tipi: ${[...new Set(nodes.map(n => n.type))].join(", ")})
- Progetti: ${projects.map(p => p.name).join(", ")}
- Opportunità: ${opportunities.length}
- Note recenti: ${notes.map(n => n.title).join(", ")}`;

    const prompt = `Sei un analista personale. Genera un report di evoluzione basato sui dati forniti.
Rispondi ESCLUSIVAMENTE con un JSON valido con questa struttura:
{
  "discovered": "Cosa emerge dai dati (pattern, nuovi interessi)",
  "learned": "Cosa sembra che l'utente abbia imparato o stia sviluppando",
  "next_steps": ["Azione 1", "Azione 2", "Azione 3"]
}
Sii incoraggiante ma concreto.`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }, { role: "user", content: context }],
    }));
    const parsed = JSON.parse(completion.choices[0].message.content || "{}");
    return NextResponse.json({ report: parsed });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}