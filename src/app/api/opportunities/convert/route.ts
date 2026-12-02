import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST(req: Request) {
  try {
    const { opportunityId } = await req.json();
    const opp = await db.opportunity.findUnique({ where: { id: opportunityId } });
    if (!opp) return NextResponse.json({ error: "Opportunità non trovata" }, { status: 404 });

    // Genera il Blueprint con l'AI
    const prompt = `Genera un piano d'azione tecnico e strategico per questa idea di prodotto:
Nome: ${opp.name}
Descrizione: ${opp.description}
Rispondi in JSON:
{
  "techStack": ["Tech 1", "Tech 2"],
  "milestones": ["Fase 1: ...", "Fase 2: ..."],
  "risks": ["Rischio 1"]
}`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    const blueprint = completion.choices[0].message.content;

    const project = await db.project.create({
      data: {
        name: opp.name,
        description: opp.description || "",
        status: "IDEA",
        blueprint: blueprint
      },
    });

    await db.opportunity.update({ where: { id: opportunityId }, data: { status: "CONVERTED_TO_PROJECT" } });
    return NextResponse.json({ ok: true, project });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}