import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const inputSchema = z.object({ projectId: z.string().min(1) });
const planSchema = z.object({
  milestones: z.array(z.string().trim().min(3).max(180)).min(3).max(8),
  weeklyPlan: z.array(z.object({
    week: z.number().int().min(1).max(26),
    focus: z.string().min(3).max(120),
    deliverables: z.array(z.string().min(3).max(180)).min(1).max(4),
  })).min(2).max(8),
  risks: z.array(z.string().min(5).max(240)).max(6).default([]),
  definitionOfDone: z.array(z.string().min(5).max(180)).min(2).max(6),
  firstAction: z.string().min(5).max(180),
});

export async function POST(req: Request) {
  try {
    const input = inputSchema.safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Progetto non valido." }, { status: 400 });
    const project = await db.project.findUnique({ where: { id: input.data.projectId } });
    if (!project) return NextResponse.json({ error: "Progetto non trovato." }, { status: 404 });
    const [tasks, skills, relatedNodes] = await Promise.all([
      db.task.findMany({ where: { projectId: project.id }, orderBy: { createdAt: "asc" } }),
      db.skill.findMany({ orderBy: { currentLevel: "asc" }, take: 10 }),
      db.graphNode.findMany({ where: { confidence: { not: "REJECTED" }, OR: [{ label: { contains: project.name, mode: "insensitive" } }, { description: { contains: project.name, mode: "insensitive" } }] }, take: 8 }),
    ]);
    const context = {
      project: { name: project.name, description: project.description, currentStatus: project.status, existingBlueprint: project.blueprint },
      existingTasks: tasks.map(task => ({ title: task.title, completed: task.completed })),
      skills: skills.map(skill => ({ name: skill.name, level: skill.currentLevel, target: skill.targetLevel })),
      relatedKnowledge: relatedNodes.map(node => ({ type: node.type, label: node.label, description: node.description })),
    };
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un project manager esperto in progetti piccoli e realizzabili da una persona. Crea un piano operativo concreto e non sovradimensionato. Le milestone devono essere attività verificabili e ordinate. Il piano settimanale deve essere realistico, con deliverable osservabili. Non duplicare le attività già esistenti: se sono già presenti, non riproporle. Considera le competenze effettive e segnala rischi. Restituisci SOLO JSON: {\"milestones\":[\"...\"],\"weeklyPlan\":[{\"week\":1,\"focus\":\"...\",\"deliverables\":[\"...\"]}],\"risks\":[\"...\"],\"definitionOfDone\":[\"...\"],\"firstAction\":\"...\"}" },
        { role: "user", content: JSON.stringify(context) },
      ],
    }));
    const parsed = planSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!parsed.success) return NextResponse.json({ error: "Il piano generato non ha superato i controlli di qualità." }, { status: 502 });
    const existingTitles = new Set(tasks.map(task => task.title.trim().toLowerCase()));
    const newTasks = parsed.data.milestones.filter(title => !existingTitles.has(title.trim().toLowerCase()));
    const blueprint: any = {};
    try { Object.assign(blueprint, project.blueprint ? JSON.parse(project.blueprint) : {}); } catch { blueprint.originalPlan = project.blueprint; }
    Object.assign(blueprint, parsed.data);
    const updated = await db.$transaction(async tx => {
      await tx.project.update({ where: { id: project.id }, data: { blueprint: JSON.stringify(blueprint) } });
      if (newTasks.length) await tx.task.createMany({ data: newTasks.map(title => ({ projectId: project.id, title })) });
      return tx.task.findMany({ where: { projectId: project.id }, orderBy: { createdAt: "asc" } });
    });
    return NextResponse.json({ plan: parsed.data, tasks: updated, tasksAdded: newTasks.length });
  } catch (error) {
    console.error("Project execution plan failed:", error);
    return NextResponse.json({ error: "Non è stato possibile generare il piano operativo." }, { status: 500 });
  }
}
