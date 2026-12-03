import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const reviewSchema = z.object({
  headline: z.string().min(8).max(180),
  summary: z.string().min(30).max(900),
  priorities: z.array(z.object({
    title: z.string().min(3).max(120),
    reason: z.string().min(10).max(350),
    action: z.string().min(8).max(240),
    horizon: z.enum(["TODAY", "THIS_WEEK", "LATER"]),
  })).min(2).max(4),
  stalledItems: z.array(z.object({ title: z.string().min(3).max(120), reason: z.string().min(8).max(240), suggestedMove: z.string().min(8).max(240) })).max(4),
  skillFocus: z.string().min(8).max(240),
  question: z.string().min(8).max(240),
});

export async function POST() {
  try {
    const [projects, tasks, opportunities, skills, ideas, notes] = await Promise.all([
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { updatedAt: "asc" }, take: 20 }),
      db.task.findMany({ where: { completed: false }, orderBy: { createdAt: "asc" }, take: 40 }),
      db.opportunity.findMany({ where: { status: "NEW" }, orderBy: { weightedScore: "desc" }, take: 12 }),
      db.skill.findMany({ orderBy: { currentLevel: "asc" }, take: 20 }),
      db.idea.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
      db.note.findMany({ orderBy: { createdAt: "desc" }, take: 12, select: { title: true, tags: true, createdAt: true } }),
    ]);
    const context = {
      projects: projects.map(p => ({ name: p.name, status: p.status, description: p.description, lastUpdated: p.updatedAt })),
      openTasks: tasks.map(t => ({ title: t.title, createdAt: t.createdAt, projectId: t.projectId })),
      opportunities: opportunities.map(o => ({ name: o.name, score: o.weightedScore, status: o.status })),
      skills: skills.map(s => ({ name: s.name, current: s.currentLevel, target: s.targetLevel })),
      recentIdeas: ideas.map(i => ({ content: i.content.slice(0, 300), createdAt: i.createdAt })),
      recentNotes: notes.map(n => ({ title: n.title, tags: n.tags, createdAt: n.createdAt })),
    };
    if (!projects.length && !tasks.length && !opportunities.length && !skills.length && !ideas.length && !notes.length) {
      return NextResponse.json({ error: "Aggiungi qualche progetto, idea o competenza prima di generare la revisione." }, { status: 400 });
    }
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un advisor operativo personale. Genera una revisione settimanale concreta e sobria basata ESCLUSIVAMENTE sui dati forniti. Non inventare progressi, scadenze o blocchi. Scegli massimo 3 priorità e privilegia il completamento rispetto all'avvio di nuove idee. Segnala elementi fermi solo se la data lo supporta. Non essere motivazionale in modo generico: ogni consiglio deve portare a un'azione specifica e piccola. Restituisci JSON in italiano: {\"headline\":\"...\",\"summary\":\"...\",\"priorities\":[{\"title\":\"...\",\"reason\":\"...\",\"action\":\"...\",\"horizon\":\"TODAY\"}],\"stalledItems\":[{\"title\":\"...\",\"reason\":\"...\",\"suggestedMove\":\"...\"}],\"skillFocus\":\"...\",\"question\":\"...\"}" },
        { role: "user", content: JSON.stringify(context) },
      ],
    }));
    const parsed = reviewSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!parsed.success) return NextResponse.json({ error: "La revisione generata non ha superato i controlli di qualità." }, { status: 502 });
    return NextResponse.json({ review: parsed.data, generatedAt: new Date().toISOString(), dataCoverage: { projects: projects.length, tasks: tasks.length, opportunities: opportunities.length, skills: skills.length, ideas: ideas.length, notes: notes.length } });
  } catch (error) {
    console.error("Weekly review failed:", error);
    return NextResponse.json({ error: "Non è stato possibile generare la revisione. Riprova." }, { status: 500 });
  }
}
