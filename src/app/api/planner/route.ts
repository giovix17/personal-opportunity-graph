import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const requestSchema = z.object({
  hours: z.coerce.number().min(0.5).max(16),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).default("09:00"),
  energy: z.enum(["HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
});
const aiPlanSchema = z.object({
  blocks: z.array(z.object({
    candidateIndex: z.number().int().min(0).max(30),
    durationMinutes: z.number().int().min(15).max(120),
    reason: z.string().min(5).max(240),
  })).min(1).max(6),
});

type Candidate = { kind: string; title: string; detail: string };

function buildTimeline(
  blocks: Array<{ title: string; reason: string; durationMinutes: number; kind: "FOCUS" | "BREAK" }>,
  startTime: string,
  availableMinutes: number,
) {
  const [hours, minutes] = startTime.split(":").map(Number);
  let cursor = hours * 60 + minutes;
  let total = 0;
  const schedule: Array<{ start: string; end: string; durationMinutes: number; title: string; reason: string; kind: "FOCUS" | "BREAK" }> = [];
  for (const block of blocks) {
    if (total + block.durationMinutes > availableMinutes) break;
    const start = cursor;
    cursor += block.durationMinutes;
    total += block.durationMinutes;
    const format = (value: number) => {
      const normalized = value % (24 * 60);
      return String(Math.floor(normalized / 60)).padStart(2, "0") + ":" + String(normalized % 60).padStart(2, "0");
    };
    schedule.push({ ...block, start: format(start), end: format(cursor) });
  }
  return { schedule, totalMinutes: total };
}

function fallbackBlocks(candidates: Candidate[], availableMinutes: number) {
  const count = Math.min(candidates.length, Math.max(1, Math.floor(availableMinutes / 75)));
  const focusBudget = Math.max(25, Math.floor(availableMinutes * 0.82));
  const perBlock = Math.max(25, Math.floor(focusBudget / count / 5) * 5);
  const blocks: Array<{ title: string; reason: string; durationMinutes: number; kind: "FOCUS" | "BREAK" }> = [];
  let remaining = availableMinutes;
  candidates.slice(0, count).forEach((candidate, index) => {
    const duration = Math.min(perBlock, remaining);
    if (duration < 15) return;
    blocks.push({
      title: candidate.title,
      reason: candidate.detail || "Priorità ricavata dagli elementi già presenti nel tuo spazio.",
      durationMinutes: duration,
      kind: "FOCUS",
    });
    remaining -= duration;
    if (index < count - 1 && remaining >= 10) {
      blocks.push({ title: "Pausa e reset", reason: "Stacca brevemente prima del prossimo blocco.", durationMinutes: Math.min(10, remaining), kind: "BREAK" });
      remaining -= Math.min(10, remaining);
    }
  });
  return blocks;
}

export async function POST(req: Request) {
  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Controlla ore disponibili, orario di inizio e livello di energia." }, { status: 400 });
    const { hours, startTime, energy } = parsed.data;
    const availableMinutes = Math.round(hours * 60);
    const [projects, opportunities, skills, tasks] = await Promise.all([
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, take: 12, orderBy: { updatedAt: "desc" } }),
      db.opportunity.findMany({ where: { status: "NEW" }, take: 8, orderBy: { weightedScore: "desc" } }),
      db.skill.findMany({ where: { currentLevel: { lt: 5 } }, take: 10, orderBy: { currentLevel: "asc" } }),
      db.task.findMany({ where: { completed: false }, take: 20, orderBy: { createdAt: "asc" } }),
    ]);

    const projectById = new Map(projects.map(project => [project.id, project]));
    const candidates: Candidate[] = [
      ...tasks.map(task => ({
        kind: "TASK",
        title: task.title,
        detail: projectById.get(task.projectId)?.name
          ? "Attività aperta del progetto " + projectById.get(task.projectId)!.name
          : "Attività aperta già registrata.",
      })),
      ...projects.filter(project => !tasks.some(task => task.projectId === project.id)).map(project => ({
        kind: "PROJECT", title: project.name, detail: "Progetto attivo senza attività aperte registrate.",
      })),
      ...opportunities.map(opportunity => ({
        kind: "OPPORTUNITY", title: opportunity.name, detail: "Opportunità da valutare; punteggio registrato: " + (opportunity.weightedScore ?? "non disponibile") + ".",
      })),
      ...skills.map(skill => ({
        kind: "SKILL", title: "Sviluppare " + skill.name, detail: "Livello attuale " + skill.currentLevel + "/5, obiettivo " + skill.targetLevel + "/5.",
      })),
    ].slice(0, 30);

    if (!candidates.length) {
      candidates.push({ kind: "START", title: "Costruisci la tua prima priorità", detail: "Non ci sono ancora attività o progetti registrati. Usa questo blocco per catturare un obiettivo concreto." });
    }

    let blocks: Array<{ title: string; reason: string; durationMinutes: number; kind: "FOCUS" | "BREAK" }> = [];
    let source: "AI" | "GROUNDED_FALLBACK" = "GROUNDED_FALLBACK";
    try {
      const completion = await withRetry(() => openai.chat.completions.create({
        model: "automatic",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "Sei un planner operativo. Scegli soltanto candidati esistenti usando il loro indice esatto; non inventare attività, progetti, scadenze o dettagli. Crea da 1 a 4 blocchi di focus e assegna a ciascuno 25-90 minuti. Energia HIGH: colloca prima le attività cognitive più impegnative. MEDIUM: alterna. LOW: preferisci azioni brevi e semplici. Non includere pause: saranno inserite dal sistema. Le durate complessive non devono superare il tempo disponibile. Restituisci JSON: {\"blocks\":[{\"candidateIndex\":0,\"durationMinutes\":45,\"reason\":\"Motivazione concreta\"}]}",
          },
          { role: "user", content: JSON.stringify({ availableMinutes, energy, candidates }) },
        ],
      }));
      const result = aiPlanSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
      if (!result.success) throw new Error("AI planner output failed validation");
      let remaining = availableMinutes;
      blocks = result.data.blocks.flatMap(item => {
        const candidate = candidates[item.candidateIndex];
        if (!candidate || remaining < 15) return [];
        const duration = Math.min(item.durationMinutes, remaining, 90);
        remaining -= duration;
        return [{ title: candidate.title, reason: item.reason, durationMinutes: duration, kind: "FOCUS" as const }];
      });
      if (!blocks.length) throw new Error("AI planner returned no usable blocks");
      source = "AI";
    } catch (error) {
      console.warn("Planner AI unavailable; using grounded fallback:", error);
      blocks = fallbackBlocks(candidates, availableMinutes);
    }

    const withBreaks: typeof blocks = [];
    let focusSinceBreak = 0;
    for (const block of blocks) {
      if (focusSinceBreak >= 75 && withBreaks.reduce((sum, item) => sum + item.durationMinutes, 0) + 10 <= availableMinutes) {
        withBreaks.push({ title: "Pausa e reset", reason: "Una pausa breve aiuta a recuperare attenzione.", durationMinutes: 10, kind: "BREAK" });
        focusSinceBreak = 0;
      }
      withBreaks.push(block);
      focusSinceBreak += block.durationMinutes;
    }
    const timeline = buildTimeline(withBreaks, startTime, availableMinutes);
    const focusMinutes = timeline.schedule.filter(item => item.kind === "FOCUS").reduce((sum, item) => sum + item.durationMinutes, 0);
    return NextResponse.json({
      planner: {
        schedule: timeline.schedule,
        totalMinutes: timeline.totalMinutes,
        focusMinutes,
        availableMinutes,
        startTime,
        energy,
        source,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Planner generation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile creare il piano. Riprova tra poco." }, { status: 500 });
  }
}
