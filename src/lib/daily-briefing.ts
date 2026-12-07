export type BriefingProject = { id: string; name: string; status: string };
export type BriefingTask = { id: string; projectId: string; title: string; completed: boolean; createdAt: Date | string };
export type BriefingDecision = { id: string; title: string; status: string; reviewAt: Date | string | null };

function daysBetween(from: Date | string, to: Date) {
  const date = from instanceof Date ? from : new Date(from);
  if (!Number.isFinite(date.getTime())) return null;
  return Math.max(0, Math.floor((to.getTime() - date.getTime()) / 86_400_000));
}

export function buildDailyBriefing(input: {
  projects: BriefingProject[];
  tasks: BriefingTask[];
  decisions: BriefingDecision[];
  recentNotes: number;
  openTasksTotal?: number;
  taskCoverageComplete?: boolean;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const projectIds = new Set(input.projects.map(project => project.id));
  const tasksByProject = new Map<string, number>();
  for (const task of input.tasks) {
    if (projectIds.has(task.projectId)) tasksByProject.set(task.projectId, (tasksByProject.get(task.projectId) ?? 0) + 1);
  }

  const recommendations: Array<{ id: string; kind: "DECISION" | "TASK" | "PROJECT"; title: string; description: string; action: string; priority: number }> = [];
  for (const decision of input.decisions) {
    if (decision.status !== "OPEN" || !decision.reviewAt) continue;
    const reviewAt = decision.reviewAt instanceof Date ? decision.reviewAt : new Date(decision.reviewAt);
    if (!Number.isFinite(reviewAt.getTime()) || reviewAt.getTime() > now.getTime()) continue;
    const overdue = daysBetween(reviewAt, now) ?? 0;
    recommendations.push({
      id: decision.id, kind: "DECISION", title: decision.title,
      description: overdue === 0 ? "La revisione è prevista per oggi." : `Revisione non registrata da ${overdue} giorni.`,
      action: "Confronta l'esito reale con quello atteso nel diario decisionale.", priority: 100 + Math.min(overdue, 30),
    });
  }
  for (const task of input.tasks) {
    if (task.completed || !projectIds.has(task.projectId)) continue;
    const age = daysBetween(task.createdAt, now);
    if (age === null || age < 14) continue;
    recommendations.push({
      id: task.id, kind: "TASK", title: task.title,
      description: `Attività ancora aperta da ${age} giorni.`,
      action: "Verifica se è ancora prioritaria, bloccata o da ridimensionare.", priority: 50 + Math.min(age, 30),
    });
  }
  for (const project of input.projects) {
    if (input.taskCoverageComplete === false || project.status === "COMPLETED" || (tasksByProject.get(project.id) ?? 0) > 0) continue;
    recommendations.push({
      id: project.id, kind: "PROJECT", title: project.name,
      description: "Non risultano attività collegate a questo progetto.",
      action: "Definisci un primo passo piccolo e verificabile, oppure sospendilo consapevolmente.", priority: 25,
    });
  }
  recommendations.sort((a, b) => b.priority - a.priority || a.title.localeCompare(b.title));
  const selected = recommendations.slice(0, 5).map(({ priority: _priority, ...item }) => item);
  const openTasks = input.openTasksTotal ?? input.tasks.filter(task => !task.completed && projectIds.has(task.projectId)).length;
  const activeProjects = input.projects.filter(project => project.status !== "COMPLETED").length;
  const dueDecisionReviews = input.decisions.filter(decision => {
    if (decision.status !== "OPEN" || !decision.reviewAt) return false;
    const date = decision.reviewAt instanceof Date ? decision.reviewAt : new Date(decision.reviewAt);
    return Number.isFinite(date.getTime()) && date.getTime() <= now.getTime();
  }).length;

  return {
    greeting: "Un quadro concreto di ciò che merita attenzione oggi.",
    metrics: { activeProjects, openTasks, dueDecisionReviews, recentNotes: input.recentNotes },
    recommendations: selected,
    totalRecommendations: recommendations.length,
    methodology: "Generato da dati registrati: decisioni con revisione scaduta, attività aperte da almeno 14 giorni e progetti senza attività. Nessuna scadenza o priorità viene inventata.",
  };
}
