import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";
import { PERSONAL_NOTE_WHERE } from "@/lib/note-filters";

type Candidate = {
  kind: "task" | "opportunity" | "project" | "skill" | "empty";
  id?: string;
  title: string;
  detail?: string;
  destination: string;
  actionLabel: string;
  signal: string;
  priority: number;
};

function fallback(candidates: Candidate[]) {
  const selected = [...candidates].sort((a, b) => b.priority - a.priority)[0];
  return {
    kind: selected.kind,
    id: selected.id,
    title: selected.title,
    detail: selected.detail,
    reason: selected.signal,
    destination: selected.destination,
    actionLabel: selected.actionLabel,
    intelligence: "priority_fallback",
  };
}

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [tasks, projects, opportunities, skills, notes, nodes] = await Promise.all([
      db.task.findMany({ where: { completed: false }, orderBy: { createdAt: "asc" }, take: 30 }),
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { updatedAt: "desc" }, take: 20 }),
      db.opportunity.findMany({ where: { status: "NEW" }, orderBy: [{ weightedScore: "desc" }, { updatedAt: "desc" }], take: 8 }),
      db.skill.findMany({ where: { currentLevel: { lt: 5 } }, orderBy: { currentLevel: "asc" }, take: 8 }),
      db.note.findMany({ where: PERSONAL_NOTE_WHERE, orderBy: { createdAt: "desc" }, take: 5 }),
      db.graphNode.findMany({ where: { confidence: { not: "REJECTED" } }, orderBy: { updatedAt: "desc" }, take: 12 }),
    ]);

    const projectById = new Map(projects.map(project => [project.id, project]));
    const candidates: Candidate[] = [];

    for (const task of tasks) {
      const project = projectById.get(task.projectId);
      if (!project) continue;
      const ageDays = Math.max(0, (Date.now() - task.createdAt.getTime()) / 86400000);
      candidates.push({
        kind: "task", id: task.id, title: task.title, detail: project.name,
        destination: "work", actionLabel: "Apri progetto",
        signal: "Attività aperta collegata a un progetto attivo.",
        priority: 72 + Math.min(ageDays, 20) * 0.6,
      });
    }

    for (const opportunity of opportunities) {
      candidates.push({
        kind: "opportunity", id: opportunity.id, title: opportunity.name,
        detail: opportunity.description, destination: "opportunities", actionLabel: "Valuta opportunità",
        signal: "Opportunità nuova ancora da valutare.",
        priority: 48 + Math.max(0, Math.min(5, opportunity.weightedScore ?? 0)) * 5,
      });
    }

    for (const project of projects) {
      const openCount = tasks.filter(task => task.projectId === project.id).length;
      candidates.push({
        kind: "project", id: project.id, title: project.name, detail: project.description,
        destination: "work", actionLabel: "Apri progetto",
        signal: openCount ? "Progetto attivo con attività ancora aperte." : "Progetto attivo senza prossime attività definite.",
        priority: openCount ? 42 : 58,
      });
    }

    for (const skill of skills) {
      candidates.push({
        kind: "skill", id: skill.id, title: skill.name,
        detail: `Livello attuale ${skill.currentLevel}/5 · obiettivo ${skill.targetLevel}/5`,
        destination: "growth", actionLabel: "Apri competenze",
        signal: "Competenza con margine di crescita rispetto al livello obiettivo.",
        priority: 35 + (5 - skill.currentLevel) * 3,
      });
    }

    if (!candidates.length) {
      candidates.push({
        kind: "empty", title: "Costruiamo il tuo punto di partenza",
        detail: "Aggiungi un'idea, un progetto o una competenza: da lì potrò aiutarti a individuare la prossima mossa.",
        destination: "creation", actionLabel: "Aggiungi un'idea",
        signal: "Non ci sono ancora elementi sufficienti per suggerire un'azione concreta.",
        priority: 1,
      });
    }

    const shortlist = [...candidates].sort((a, b) => b.priority - a.priority).slice(0, 12);
    const context = {
      candidates: shortlist.map(({ priority, signal, ...candidate }) => ({ ...candidate, signal, priority: Math.round(priority) })),
      recentNotes: notes.map(note => ({ title: note.title, excerpt: note.content.slice(0, 220) })),
      profileSignals: nodes.map(node => ({ type: node.type, label: node.label })).slice(0, 12),
    };

    try {
      const completion = await withRetry(() => openai.chat.completions.create({
        model: "automatic",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "Sei il motore decisionale di un workspace personale. Scegli UNA sola prossima azione che massimizzi avanzamento concreto, coerenza con gli obiettivi e valore di apprendimento. Valuta urgenza implicita, impatto, fattibilità e contesto. Non inventare attività, titoli o ID: seleziona esclusivamente un candidato fornito. Seleziona il kind e id esatti del candidato. Scrivi una motivazione breve, specifica e non generica in italiano. Restituisci solo JSON: {\"kind\":\"task|opportunity|project|skill|empty\",\"id\":\"ID oppure stringa vuota\",\"reason\":\"motivazione\"}.",
          },
          { role: "user", content: JSON.stringify(context) },
        ],
      }));

      const parsed = JSON.parse(completion.choices?.[0]?.message?.content || "{}");
      const selected = shortlist.find(candidate =>
        candidate.kind === parsed.kind && (candidate.id || "") === (parsed.id || "")
      );
      if (selected) {
        return NextResponse.json({
          kind: selected.kind, id: selected.id, title: selected.title, detail: selected.detail,
          reason: typeof parsed.reason === "string" && parsed.reason.trim()
            ? parsed.reason.trim().slice(0, 360)
            : selected.signal,
          destination: selected.destination, actionLabel: selected.actionLabel,
          intelligence: "ai_contextual",
        });
      }
    } catch (aiError) {
      console.warn("AI next-action selection unavailable; using grounded ranking:", aiError);
    }

    return NextResponse.json(fallback(shortlist));
  } catch (error) {
    console.error("Next action generation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile individuare la prossima azione." }, { status: 500 });
  }
}
