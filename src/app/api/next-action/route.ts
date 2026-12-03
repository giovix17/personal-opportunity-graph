import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const [tasks, projects, opportunities, skills] = await Promise.all([
      db.task.findMany({ where: { completed: false }, orderBy: { createdAt: "asc" }, take: 30 }),
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { updatedAt: "desc" }, take: 20 }),
      db.opportunity.findMany({ where: { status: "NEW" }, orderBy: [{ weightedScore: "desc" }, { updatedAt: "desc" }], take: 5 }),
      db.skill.findMany({ where: { currentLevel: { lt: 5 } }, orderBy: { currentLevel: "asc" }, take: 5 }),
    ]);

    const projectById = new Map(projects.map(project => [project.id, project]));
    const task = tasks.find(item => projectById.has(item.projectId));
    if (task) {
      const project = projectById.get(task.projectId)!;
      return NextResponse.json({
        kind: "task", id: task.id, title: task.title,
        detail: project.name,
        reason: "È un'attività già definita: completarla riduce il lavoro in sospeso e fa avanzare un progetto reale.",
        destination: "work", actionLabel: "Apri progetto",
      });
    }

    const opportunity = opportunities[0];
    if (opportunity) return NextResponse.json({
      kind: "opportunity", id: opportunity.id, title: opportunity.name,
      detail: opportunity.description,
      reason: "Non hai attività aperte collegate ai progetti: questa è l'opportunità con la priorità più alta tra quelle ancora da valutare.",
      destination: "opportunities", actionLabel: "Valuta opportunità",
    });

    const project = projects[0];
    if (project) return NextResponse.json({
      kind: "project", id: project.id, title: project.name,
      detail: project.description,
      reason: "Scegli un risultato concreto e trasformalo nella prossima attività: così il progetto torna a muoversi.",
      destination: "work", actionLabel: "Apri progetto",
    });

    const skill = skills[0];
    if (skill) return NextResponse.json({
      kind: "skill", id: skill.id, title: skill.name,
      detail: `Livello attuale ${skill.currentLevel}/5 · obiettivo ${skill.targetLevel}/5`,
      reason: "Una sessione breve e intenzionale su una competenza da sviluppare può creare valore nel tempo.",
      destination: "growth", actionLabel: "Apri competenze",
    });

    return NextResponse.json({
      kind: "empty", title: "Costruiamo il tuo punto di partenza",
      detail: "Aggiungi un'idea, un progetto o una competenza: da lì potrò aiutarti a individuare la prossima mossa.",
      reason: "Non ci sono ancora elementi sufficienti per suggerire un'azione concreta.",
      destination: "creation", actionLabel: "Aggiungi un'idea",
    });
  } catch (error) {
    console.error("Next action generation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile individuare la prossima azione." }, { status: 500 });
  }
}
