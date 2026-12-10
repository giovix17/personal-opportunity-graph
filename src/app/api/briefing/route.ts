import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";
import { PERSONAL_NOTE_WHERE } from "@/lib/note-filters";

export async function POST() {
  try {
    const [projects, opps, tasks, skills, notes] = await Promise.all([
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, take: 6, orderBy: { updatedAt: "desc" } }),
      db.opportunity.findMany({ where: { status: "NEW" }, take: 4, orderBy: { weightedScore: "desc" } }),
      db.task.findMany({ where: { completed: false }, take: 10, orderBy: { createdAt: "asc" } }),
      db.skill.findMany({ where: { currentLevel: { lt: 5 } }, take: 8, orderBy: { currentLevel: "asc" } }),
      db.note.findMany({ where: PERSONAL_NOTE_WHERE, take: 5, orderBy: { createdAt: "desc" } }),
    ]);
    if (projects.length === 0 && opps.length === 0 && tasks.length === 0 && notes.length === 0 && skills.length === 0) return NextResponse.json({ briefing: "Aggiungi un progetto, una attivita o una nota per ricevere un focus contestuale." });
    const context = [
      "PROGETTI:\n" + projects.map(p => "- " + p.name + " [" + p.status + "]: " + p.description).join("\n"),
      "ATTIVITÀ APERTE:\n" + tasks.map(t => "- " + t.title).join("\n"),
      "OPPORTUNITÀ:\n" + opps.map(o => "- " + o.name + " (score " + (o.weightedScore ?? "n.d.") + "): " + o.description).join("\n"),
      "COMPETENZE DA SVILUPPARE:\n" + skills.map(s => "- " + s.name + " " + s.currentLevel + "/5 → " + s.targetLevel + "/5").join("\n"),
      "NOTE RECENTI:\n" + notes.map(n => "- " + n.title + ": " + n.content.slice(0, 300)).join("\n")
    ].join("\n\n");
    const prompt = `Sei un coach di produttività. Basandoti sui dati forniti, scrivi un "Focus del Giorno" di massimo 2 frasi. Sii diretto, motivante e indica l'azione più impattante da fare oggi. Non usare elenchi puntati, scrivi un paragrafo discorsivo.`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      messages: [{ role: "system", content: prompt }, { role: "user", content: context }],
    }));
    return NextResponse.json({ briefing: completion.choices[0].message.content });
  } catch (error) {
    // Keep provider/database diagnostics out of the public response and avoid
    // logging user content or raw provider payloads.
    console.error("Daily focus briefing failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { error: "Il briefing non è al momento disponibile." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
