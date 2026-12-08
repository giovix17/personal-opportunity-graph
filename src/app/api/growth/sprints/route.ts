import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const inputSchema = z.object({ skillId: z.string().trim().min(1).max(128) });

const phaseTemplates = [
  {
    title: "Definire il risultato e i criteri di completamento",
    detail: "Descrivi un risultato piccolo e osservabile che dimostri la competenza. Definisci 2–3 criteri per capire quando è completato.",
    window: "Giorni 1–2",
  },
  {
    title: "Studiare i concetti essenziali e completare un esercizio",
    detail: "Concentrati solo sui concetti necessari al risultato. Completa un esercizio guidato e annota i passaggi riutilizzabili.",
    window: "Giorni 3–6",
  },
  {
    title: "Realizzare una prova pratica dimostrabile",
    detail: "Applica la competenza a un caso reale, a un progetto già registrato o a un mini-progetto autonomo. Conserva una prova del risultato.",
    window: "Giorni 7–10",
  },
  {
    title: "Raccogliere feedback e rivalutare il livello",
    detail: "Confronta il risultato con i criteri iniziali, chiedi un feedback e aggiorna il livello solo se hai evidenze sufficienti.",
    window: "Giorni 11–14",
  },
];

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Seleziona una competenza valida." }, { status: 400 });
  }

  try {
    const skill = await db.skill.findUnique({ where: { id: parsed.data.skillId } });
    if (!skill) return NextResponse.json({ error: "Competenza non trovata." }, { status: 404 });

    const name = `Sprint di crescita · ${skill.name}`;
    const project = await db.$transaction(async tx => {
      const existing = await tx.project.findFirst({
        where: { name, status: { not: "COMPLETED" } },
        select: { id: true },
      });
      if (existing) return { duplicate: true as const, id: existing.id, tasks: [] as Array<{ id: string; title: string; completed: boolean }> };

      const blueprint = {
        kind: "SKILL_GROWTH_SPRINT",
        skillId: skill.id,
        skillName: skill.name,
        category: skill.category,
        startingLevel: skill.currentLevel,
        targetLevel: skill.targetLevel,
        durationDays: 14,
        createdAt: new Date().toISOString(),
        phases: phaseTemplates,
        completionRule: "Il livello della competenza va aggiornato solo dopo aver verificato il deliverable e raccolto evidenze.",
      };

      const created = await tx.project.create({
        data: {
          name,
          description: `Sprint di 14 giorni per sviluppare ${skill.name}. Punto di partenza: livello ${skill.currentLevel}/5; obiettivo dichiarato: ${skill.targetLevel}/5. Completa le quattro attività e conserva una prova pratica prima di aggiornare il livello.`,
          status: "DEVELOPMENT",
          blueprint: JSON.stringify(blueprint),
        },
        select: { id: true, name: true, description: true, status: true },
      });
      await tx.task.createMany({
        data: phaseTemplates.map((phase, index) => ({
          projectId: created.id,
          title: `${phase.window}: ${phase.title}`,
          completed: false,
        })),
      });
      const tasks = await tx.task.findMany({
        where: { projectId: created.id },
        orderBy: { createdAt: "asc" },
        select: { id: true, title: true, completed: true },
      });
      return { duplicate: false as const, ...created, tasks };
    });

    if (project.duplicate) {
      return NextResponse.json({
        error: "Esiste già uno sprint attivo per questa competenza.",
        projectId: project.id,
      }, { status: 409 });
    }

    return NextResponse.json({ project, tasksCreated: project.tasks.length }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Skill growth sprint creation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile avviare lo sprint." }, { status: 500 });
  }
}
