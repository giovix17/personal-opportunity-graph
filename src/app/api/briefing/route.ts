import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST() {
  try {
    const projects = await db.project.findMany({ where: { status: { not: "COMPLETED" } }, take: 5 });
    const opps = await db.opportunity.findMany({ where: { status: "NEW" }, take: 3 });
    if (projects.length === 0 && opps.length === 0) return NextResponse.json({ briefing: "Aggiungi un progetto o un'opportunità per ricevere il tuo briefing quotidiano." });

    const context = `PROGETTI IN CORSO:\n${projects.map(p => `- ${p.name}: ${p.description}`).join("\n")}\n\nOPPORTUNITÀ DA ESPLORARE:\n${opps.map(o => `- ${o.name}: ${o.description}`).join("\n")}`;
    const prompt = `Sei un coach di produttività. Basandoti sui dati forniti, scrivi un "Focus del Giorno" di massimo 2 frasi. Sii diretto, motivante e indica l'azione più impattante da fare oggi. Non usare elenchi puntati, scrivi un paragrafo discorsivo.`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      messages: [{ role: "system", content: prompt }, { role: "user", content: context }],
    }));
    return NextResponse.json({ briefing: completion.choices[0].message.content });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}