import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const requestSchema = z.object({
  goal: z.string().trim().min(3).max(180),
  currentLevel: z.string().trim().max(40).optional(),
  skillId: z.string().optional(),
});
const responseSchema = z.object({
  path: z.array(z.object({
    step: z.number().int().min(1).max(8),
    title: z.string().min(3).max(120),
    description: z.string().min(20).max(900),
    resources: z.array(z.string().min(2).max(120)).max(4).default([]),
  })).min(3).max(6),
});

export async function POST(req: Request) {
  try {
    const input = requestSchema.safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Inserisci un obiettivo di apprendimento valido." }, { status: 400 });

    const relatedSkill = input.data.skillId
      ? await db.skill.findUnique({ where: { id: input.data.skillId } })
      : await db.skill.findFirst({ where: { name: { contains: input.data.goal, mode: "insensitive" } } });
    const level = relatedSkill
      ? `Livello dichiarato: ${relatedSkill.currentLevel}/5; obiettivo: ${relatedSkill.targetLevel}/5.`
      : `Livello dichiarato dall'utente: ${input.data.currentLevel || "non specificato"}.`;

    const context = {
      goal: input.data.goal,
      level,
      userSkills: (await db.skill.findMany({ orderBy: { currentLevel: "asc" }, take: 12 }))
        .map(skill => ({ name: skill.name, category: skill.category, current: skill.currentLevel, target: skill.targetLevel })),
      activeProjects: (await db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { updatedAt: "desc" }, take: 5 }))
        .map(project => ({ name: project.name, description: project.description })),
    };

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un learning designer e mentor. Crea un percorso concreto e personalizzato, in italiano, di 3-6 tappe progressive. Ogni tappa deve produrre un risultato verificabile, non solo studio passivo. Inserisci almeno un mini-progetto pratico e una verifica finale. Adatta il carico a una persona che vuole imparare facendo. Non inventare link web: nelle risorse indica nomi di strumenti, documentazioni ufficiali o tipologie di materiale, non URL. Ordina le tappe. Restituisci SOLO JSON: {\"path\":[{\"step\":1,\"title\":\"...\",\"description\":\"...\",\"resources\":[\"...\"]}]}" },
        { role: "user", content: JSON.stringify(context) },
      ],
    }));
    const raw = JSON.parse(completion.choices?.[0]?.message?.content || "{}");
    const validated = responseSchema.safeParse(raw);
    if (!validated.success) return NextResponse.json({ error: "Il percorso generato non ha superato i controlli di qualità. Riprova." }, { status: 502 });
    return NextResponse.json({ path: validated.data.path, basedOn: relatedSkill ? { skillId: relatedSkill.id, skillName: relatedSkill.name, currentLevel: relatedSkill.currentLevel, targetLevel: relatedSkill.targetLevel } : null });
  } catch (error) {
    console.error("Learning path generation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile generare il percorso. Verifica che il servizio AI sia disponibile." }, { status: 500 });
  }
}
