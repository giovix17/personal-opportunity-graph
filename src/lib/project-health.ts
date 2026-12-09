export type ProjectHealthLabel = "COMPLETATO" | "PRONTO_PER_CHIUSURA" | "DA_AVVIARE" | "IN_STALLO" | "DA_MONITORARE" | "IN_CORSO";
type ProjectRecord = { id: string; name: string; description: string; status: string; createdAt: Date; updatedAt: Date };
type TaskGroup = { projectId: string; completed: boolean; _count: { _all: number } };

export function buildProjectHealth(projects: ProjectRecord[], taskGroups: TaskGroup[], now: Date) {
  const taskMap = new Map<string, { open: number; completed: number }>();
  for (const group of taskGroups) {
    const current = taskMap.get(group.projectId) || { open: 0, completed: 0 };
    if (group.completed) current.completed += group._count._all;
    else current.open += group._count._all;
    taskMap.set(group.projectId, current);
  }

  const items = projects.map(project => {
    const tasks = taskMap.get(project.id) || { open: 0, completed: 0 };
    const total = tasks.open + tasks.completed;
    const daysSinceUpdate = Math.max(0, Math.floor((now.getTime() - project.updatedAt.getTime()) / 86_400_000));
    const ageDays = Math.max(0, Math.floor((now.getTime() - project.createdAt.getTime()) / 86_400_000));
    const signals: string[] = [];
    let attentionScore = 0;
    let nextAction = "Rivedi il prossimo risultato concreto e definisci il passo successivo.";

    if (project.status === "COMPLETED") {
      return {
        id: project.id, name: project.name, description: project.description, status: project.status,
        label: "COMPLETATO" as const, attentionScore: 0, tasks: { open: tasks.open, completed: tasks.completed, total },
        progress: total ? Math.round((tasks.completed / total) * 100) : 100,
        daysSinceUpdate, ageDays, signals: ["Progetto contrassegnato come completato."],
        nextAction: "Nessuna azione richiesta. Riaprilo solo se decidi di riprendere il lavoro.",
      };
    }

    if (total === 0) {
      attentionScore += 35;
      signals.push("Non sono ancora registrate attività operative.");
      nextAction = "Definisci un primo passo piccolo, verificabile e realizzabile in una sessione.";
    }
    if (daysSinceUpdate >= 30) {
      attentionScore += 35;
      signals.push(`Nessun aggiornamento registrato da ${daysSinceUpdate} giorni.`);
      nextAction = "Decidi se riattivarlo con un'azione concreta, ridurne lo scope o metterlo in pausa.";
    } else if (daysSinceUpdate >= 14) {
      attentionScore += 20;
      signals.push(`Ultimo aggiornamento registrato ${daysSinceUpdate} giorni fa.`);
      if (total > 0) nextAction = "Fai un controllo rapido: scegli una sola attività aperta da portare avanti.";
    }
    if (project.status === "IDEA" && ageDays >= 14) {
      attentionScore += 10;
      signals.push(`L'idea è registrata da ${ageDays} giorni e non è ancora passata alla ricerca.`);
      nextAction = "Convalida il problema con una ricerca breve prima di investire nello sviluppo.";
    }
    if (tasks.open >= 8) {
      attentionScore += 10;
      signals.push(`${tasks.open} attività ancora aperte: possibile coda troppo ampia.`);
      if (daysSinceUpdate < 14) nextAction = "Riduci il lavoro in corso: seleziona una sola attività prioritaria.";
    }
    attentionScore = Math.min(100, attentionScore);
    const label: ProjectHealthLabel = total > 0 && tasks.open === 0
      ? "PRONTO_PER_CHIUSURA"
      : daysSinceUpdate >= 30
        ? "IN_STALLO"
        : attentionScore >= 35
          ? "DA_AVVIARE"
          : attentionScore >= 20
            ? "DA_MONITORARE"
            : "IN_CORSO";
    if (total > 0 && tasks.open === 0) {
      signals.push("Tutte le attività registrate risultano completate.");
      nextAction = "Verifica il risultato e valuta se contrassegnare il progetto come completato.";
    }
    if (signals.length === 0) signals.push("Nessun segnale di attenzione rilevato dai dati disponibili.");
    return {
      id: project.id, name: project.name, description: project.description, status: project.status,
      label, attentionScore, tasks: { open: tasks.open, completed: tasks.completed, total },
      progress: total ? Math.round((tasks.completed / total) * 100) : 0,
      daysSinceUpdate, ageDays, signals, nextAction,
    };
  });

  const active = items.filter(item => item.status !== "COMPLETED");
  const ranked = [...active].sort((a, b) => b.attentionScore - a.attentionScore || b.daysSinceUpdate - a.daysSinceUpdate || a.name.localeCompare(b.name));
  return {
    items: ranked,
    summary: {
      total: projects.length,
      active: active.length,
      atRisk: active.filter(item => item.label === "IN_STALLO" || item.label === "DA_MONITORARE").length,
      needsStart: active.filter(item => item.label === "DA_AVVIARE").length,
      readyToClose: active.filter(item => item.label === "PRONTO_PER_CHIUSURA").length,
      completed: items.filter(item => item.status === "COMPLETED").length,
    },
    methodology: "Indice di attenzione operativo, non misura del valore o delle probabilità di successo del progetto. Usa esclusivamente stato, date di creazione/aggiornamento e conteggio delle attività. Un aggiornamento non prova che sia stato svolto lavoro; l'assenza di aggiornamenti non prova che il progetto sia abbandonato.",
  };
}
