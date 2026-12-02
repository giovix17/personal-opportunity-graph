import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST(req: Request) {
  try {
    const { hours } = await req.json();
    const projects = await db.project.findMany({ where: { status: { not: "COMPLETED" } } });
    const opportunities = await db.opportunity.findMany({ where: { status: "NEW" } });
    const skills = await db.skill.findMany({ where: { currentLevel: { lt: 5 } } });

    const context = `PROGETTI ATTIVI: ${projects.map(p => p.name).join(", ")}
OPPORTUNITÀ: ${opportunities.map(o => o.name).join(", ")}
COMPETENZE DA MIGLIORARE: ${skills.map(s => s.name).join(", ")}`;

    const prompt = `Sei un coach di produttività. L'utente ha ${hours} ore libere oggi.
Basandoti su questi dati: \n${context}\n
Crea un'agenda dettagliata a blocchi di tempo. Sii specifico. Includi almeno un blocco di deep work su un progetto.
Rispondi in JSON: {"schedule": [{"time": "09:00 - 10:30", "task": "Cosa fare", "reason": "Perché"}]}`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    return NextResponse.json({ planner: JSON.parse(completion.choices[0].message.content || "{}") });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}