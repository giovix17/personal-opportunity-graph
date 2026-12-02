import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const requestSchema = z.object({ hours: z.coerce.number().min(0.5).max(16) });
const plannerSchema = z.object({
  schedule: z.array(z.object({
    time: z.string().min(3).max(40),
    task: z.string().min(2).max(180),
    reason: z.string().min(3).max(400),
  })).min(1).max(12),
});

export async function POST(req: Request) {
  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Indica un numero di ore compreso tra 0,5 e 16." }, { status: 400 });
    const hours = parsed.data.hours;
    const [projects, opportunities, skills, tasks, notes] = await Promise.all([
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, take: 12, orderBy: { updatedAt: "desc" } }),
      db.opportunity.findMany({ where: { status: "NEW" }, take: 8, orderBy: { weightedScore: "desc" } }),
      db.skill.findMany({ where: { currentLevel: { lt: 5 } }, take: 10, orderBy: { currentLevel: "asc" } }),
      db.task.findMany({ where: { completed: false }, take: 20, orderBy: { createdAt: "asc" } }),
      db.note.findMany({ take: 8, orderBy: { createdAt: "desc" } }),
    ]);
    const context = `PROGETTI ATTIVI: ${projects.map(p => `${p.name} [${p.status}]`).join("; ") || "Nessuno"}
OPPORTUNITÀ PRIORITARIE: ${opportunities.map(o => `${o.name} (score ${o.weightedScore ?? "n.d."})`).join("; ") || "Nessuna"}
COMPETENZE DA SVILUPPARE: ${skills.map(s => `${s.name} livello ${s.currentLevel}/5 → ${s.targetLevel}/5`).join("; ") || "Nessuna"}
ATTIVITÀ APERTE: ${tasks.map(t => t.title).join("; ") || "Nessuna"}
NOTE UTILI: ${notes.map(n => n.title + ": " + n.content.slice(0, 250)).join("; ") || "Nessuna"}`;
    const prompt = `Sei un planner pragmatico. Crea un'agenda realistica per ${hours} ore disponibili. Considera prima attività aperte e progetti già attivi; inserisci al massimo 3 priorità principali, alterna lavoro concentrato e pause, non inventare scadenze né orari assoluti perché l’utente non ha indicato quando inizia. Suddividi in blocchi numerati con durata (es. "Blocco 1 · 60 min"), che nel complesso coprano circa ${hours} ore. Restituisci SOLO JSON: {"schedule":[{"time":"Blocco 1 · 60 min","task":"Azione concreta","reason":"Perché è la priorità"}]}.`;
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }, { role: "user", content: context }],
    }));
    const result = plannerSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!result.success) throw new Error("Il planner ha restituito un formato non valido.");
    return NextResponse.json({ planner: result.data });
  } catch (error) {
    console.error("Planner generation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile creare il piano. Riprova tra poco." }, { status: 500 });
  }
}
