import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const requestSchema = z.object({ opportunityId: z.string().min(1) });
const blueprintSchema = z.object({
  techStack: z.array(z.string().min(1).max(100)).max(8).default([]),
  milestones: z.array(z.string().min(3).max(180)).min(2).max(8),
  risks: z.array(z.string().min(3).max(240)).max(6).default([]),
});

export async function POST(req: Request) {
  try {
    const input = requestSchema.safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Opportunità non valida." }, { status: 400 });
    const opp = await db.opportunity.findUnique({ where: { id: input.data.opportunityId } });
    if (!opp) return NextResponse.json({ error: "Opportunità non trovata." }, { status: 404 });
    if (opp.status === "CONVERTED_TO_PROJECT") return NextResponse.json({ error: "Questa opportunità è già stata trasformata in progetto." }, { status: 409 });

    const prompt = `Crea un piano d'azione realistico per trasformare questa opportunità in un progetto avviabile da una sola persona. Scomponi il lavoro in milestone ordinate, concrete e verificabili; evita tecnologie superflue e indica rischi reali. Opportunità: ${opp.name}. Descrizione: ${opp.description}. Problema: ${opp.problem || "non specificato"}. Target: ${opp.target || "da validare"}. Soluzione: ${opp.solution || "da definire"}. Funzionalità MVP: ${opp.mvpFeatures}. Restituisci SOLO JSON: {"techStack":["..."],"milestones":["..."],"risks":["..."]}.`;
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    const blueprint = blueprintSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!blueprint.success) throw new Error("Il piano generato non è valido.");

    const project = await db.$transaction(async tx => {
      const created = await tx.project.create({
        data: {
          name: opp.name,
          description: opp.description || "",
          status: "IDEA",
          blueprint: JSON.stringify(blueprint.data),
        },
      });
      await tx.task.createMany({
        data: blueprint.data.milestones.map(title => ({ projectId: created.id, title })),
      });
      await tx.opportunity.update({ where: { id: opp.id }, data: { status: "CONVERTED_TO_PROJECT" } });
      return created;
    });
    return NextResponse.json({ ok: true, project, tasksCreated: blueprint.data.milestones.length });
  } catch (error) {
    console.error("Opportunity conversion failed:", error);
    return NextResponse.json({ error: "Non è stato possibile creare il progetto. L'opportunità è rimasta disponibile." }, { status: 500 });
  }
}
