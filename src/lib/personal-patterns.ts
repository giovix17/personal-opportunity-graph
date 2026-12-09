export type PatternConfidence = "limitata" | "media" | "alta";
type EventInput = { eventType: string; occurredAt: Date };
type DecisionInput = { status: string; reviewedAt: Date | null; learning: string | null; confidence: number };
type ProjectInput = { id: string; name: string; status: string; createdAt: Date; updatedAt: Date };
type CountGroup = { completed?: boolean; status?: string; _count: { _all: number } };
type PersonalPatternInput = { now: Date; events: EventInput[]; decisions: DecisionInput[]; projects: ProjectInput[]; taskGroups: CountGroup[]; factGroups: CountGroup[]; opportunityGroups: CountGroup[]; notes: { createdAt: Date }[] };

function confidenceFor(sampleSize: number): PatternConfidence {
  if (sampleSize >= 12) return "alta";
  if (sampleSize >= 5) return "media";
  return "limitata";
}
function weekStartUtc(date: Date): Date {
  const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));
  return value;
}
function dateKey(date: Date): string { return date.toISOString().slice(0, 10); }

export function buildPersonalPatterns(input: PersonalPatternInput) {
  const { now } = input;
  const cutoff14 = now.getTime() - 14 * 86_400_000;
  const cutoff30 = now.getTime() - 30 * 86_400_000;
  const reviewed = input.decisions.filter(item => item.status === "REVIEWED" && item.reviewedAt);
  const learned = reviewed.filter(item => Boolean(item.learning?.trim()));
  const completedTasks = input.taskGroups.filter(item => item.completed).reduce((sum, item) => sum + item._count._all, 0);
  const openTasks = input.taskGroups.filter(item => !item.completed).reduce((sum, item) => sum + item._count._all, 0);
  const totalTasks = completedTasks + openTasks;
  const recentlyUpdatedProjects = input.projects.filter(item => item.updatedAt.getTime() >= cutoff14);
  const staleProjects = input.projects.filter(item => item.updatedAt.getTime() < cutoff30);
  const confirmedFacts = input.factGroups.filter(item => item.status === "CONFIRMED").reduce((sum, item) => sum + item._count._all, 0);
  const proposedFacts = input.factGroups.filter(item => item.status === "PROPOSED").reduce((sum, item) => sum + item._count._all, 0);
  const patterns: Array<{ id: string; title: string; kind: string; summary: string; metric: number | null; metricLabel: string; evidence: string[]; sampleSize: number; confidence: PatternConfidence; caveat: string }> = [];

  if (reviewed.length) patterns.push({
    id: "decision-learning", title: "Apprendimento dalle decisioni", kind: "osservazione",
    summary: `${learned.length} revisioni su ${reviewed.length} contengono un apprendimento esplicito.`,
    metric: Math.round((learned.length / reviewed.length) * 100), metricLabel: "apprendimento registrato",
    evidence: [`${reviewed.length} decisioni revisionate negli ultimi 90 giorni`, `${learned.length} con una nota di apprendimento`],
    sampleSize: reviewed.length, confidence: confidenceFor(reviewed.length),
    caveat: "Misura quanto spesso annoti ciò che hai imparato, non l'accuratezza delle decisioni.",
  });
  if (totalTasks > 0) patterns.push({
    id: "task-balance", title: "Stato delle attività", kind: "fotografia attuale",
    summary: `${completedTasks} attività completate e ${openTasks} ancora aperte.`,
    metric: Math.round((completedTasks / totalTasks) * 100), metricLabel: "attività completate",
    evidence: [`${totalTasks} attività registrate`, `${completedTasks} completate · ${openTasks} aperte`],
    sampleSize: totalTasks, confidence: confidenceFor(totalTasks),
    caveat: "È una fotografia dello stato attuale: il modello dati non conserva la data di completamento, quindi non è un trend temporale.",
  });
  if (input.projects.length) patterns.push({
    id: "project-rhythm", title: "Ritmo dei progetti", kind: "osservazione",
    summary: `${recentlyUpdatedProjects.length} progetti aggiornati negli ultimi 14 giorni; ${staleProjects.length} senza aggiornamenti da almeno 30 giorni.`,
    metric: Math.round((recentlyUpdatedProjects.length / input.projects.length) * 100), metricLabel: "aggiornati negli ultimi 14 giorni",
    evidence: [`${input.projects.length} progetti analizzati`, `${recentlyUpdatedProjects.length} aggiornati di recente`, `${staleProjects.length} senza aggiornamenti da 30+ giorni`],
    sampleSize: input.projects.length, confidence: confidenceFor(input.projects.length),
    caveat: "L'aggiornamento di un progetto non prova da solo che sia stato svolto lavoro: indica soltanto una modifica registrata.",
  });
  if (confirmedFacts + proposedFacts > 0) patterns.push({
    id: "memory-validation", title: "Qualità della memoria personale", kind: "osservazione",
    summary: `${confirmedFacts} fatti confermati e ${proposedFacts} proposte ancora da verificare.`,
    metric: Math.round((confirmedFacts / (confirmedFacts + proposedFacts)) * 100),
    metricLabel: "fatti confermati sul totale confermati + proposti",
    evidence: [`${confirmedFacts} fatti confermati`, `${proposedFacts} proposte da verificare`],
    sampleSize: confirmedFacts + proposedFacts, confidence: confidenceFor(confirmedFacts + proposedFacts),
    caveat: "Il rapporto esclude fatti archiviati o superati e non valuta la verità delle informazioni: descrive soltanto il loro stato di verifica.",
  });

  const weeks = new Map<string, number>();
  const currentWeek = weekStartUtc(now);
  for (let offset = 12; offset >= 0; offset--) {
    const week = new Date(currentWeek); week.setUTCDate(week.getUTCDate() - offset * 7); weeks.set(dateKey(week), 0);
  }
  const activityDates = [
    ...input.events.map(item => item.occurredAt),
    ...reviewed.map(item => item.reviewedAt as Date),
    ...input.notes.map(item => item.createdAt),
    ...input.projects.map(item => item.createdAt),
  ];
  for (const date of activityDates) {
    const key = dateKey(weekStartUtc(date));
    if (weeks.has(key)) weeks.set(key, (weeks.get(key) || 0) + 1);
  }
  const timeline = [...weeks.entries()].map(([week, count]) => ({
    week,
    label: new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${week}T00:00:00.000Z`)),
    count,
  }));
  const opportunityStatuses = input.opportunityGroups.map(item => ({ status: item.status || "NON SPECIFICATO", count: item._count._all })).sort((a, b) => b.count - a.count);
  return {
    patterns, timeline,
    activity: {
      events: input.events.length, decisionReviews: reviewed.length, notes: input.notes.length,
      projectsCreated: input.projects.filter(item => item.createdAt.getTime() >= now.getTime() - 90 * 86_400_000).length,
    },
    opportunityStatuses, generatedAt: now.toISOString(),
    methodology: "Analisi deterministica e in sola lettura dei dati registrati. Le osservazioni descrivono frequenze e stati; non deducono motivazioni, tratti psicologici o causalità. Le finestre temporali e i limiti del modello dati sono mostrati accanto a ogni indicatore.",
  };
}
