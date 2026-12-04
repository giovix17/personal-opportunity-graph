export type FocusTask = { id: string; projectId: string; title: string; completed: boolean; createdAt: Date | string };
export type FocusProject = { id: string; name: string; status: string };
export type FocusDecision = { id: string; title: string; status: string; reviewAt: Date | string | null; confidence: number };

function elapsedDays(value: Date | string, now: Date): number | null {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / 86_400_000));
}

export function buildExecutionFocus(
  projects: FocusProject[],
  tasks: FocusTask[],
  decisions: FocusDecision[],
  now = new Date(),
) {
  const projectById = new Map(projects.map(project => [project.id, project]));
  const tasksByProject = new Map<string, FocusTask[]>();
  for (const task of tasks) {
    if (!projectById.has(task.projectId)) continue;
    const group = tasksByProject.get(task.projectId) ?? [];
    group.push(task);
    tasksByProject.set(task.projectId, group);
  }

  const recommendations: Array<{
    id: string; kind: "DECISION" | "TASK" | "PROJECT";
    title: string; detail: string; reason: string;
    destination: "mission" | "work"; score: number;
    ageDays: number | null; confidence?: number;
  }> = [];

  for (const decision of decisions) {
    if (decision.status !== "OPEN" || !decision.reviewAt) continue;
    const reviewAt = decision.reviewAt instanceof Date ? decision.reviewAt : new Date(decision.reviewAt);
    if (!Number.isFinite(reviewAt.getTime()) || reviewAt.getTime() > now.getTime()) continue;
    const overdueDays = elapsedDays(reviewAt, now) ?? 0;
    recommendations.push({
      id: decision.id, kind: "DECISION", title: decision.title,
      detail: overdueDays === 0 ? "La data di revisione è oggi." : `Revisione prevista ${overdueDays} giorni fa.`,
      reason: "Confronta l'esito reale con quello atteso e registra ciò che hai imparato.",
      destination: "mission", score: 100 + Math.min(overdueDays, 30),
      ageDays: overdueDays, confidence: decision.confidence,
    });
  }

  for (const task of tasks) {
    if (task.completed || !projectById.has(task.projectId)) continue;
    const ageDays = elapsedDays(task.createdAt, now);
    if (ageDays === null || ageDays < 14) continue;
    const project = projectById.get(task.projectId)!;
    recommendations.push({
      id: task.id, kind: "TASK", title: task.title,
      detail: project.name,
      reason: `Attività ancora aperta e registrata da ${ageDays} giorni. Verifica se è ancora attuale, se va ridotta o se è bloccata.`,
      destination: "work", score: 40 + Math.min(ageDays, 30),
      ageDays,
    });
  }

  for (const project of projects) {
    if (project.status === "COMPLETED") continue;
    const projectTasks = tasksByProject.get(project.id) ?? [];
    if (projectTasks.length !== 0) continue;
    recommendations.push({
      id: project.id, kind: "PROJECT", title: project.name,
      detail: "Progetto senza attività registrate.",
      reason: "Definisci un primo passo piccolo e verificabile, oppure lascia il progetto in attesa se non è più prioritario.",
      destination: "work", score: 20, ageDays: null,
    });
  }

  recommendations.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const counts = {
    dueDecisionReviews: recommendations.filter(item => item.kind === "DECISION").length,
    longOpenTasks: recommendations.filter(item => item.kind === "TASK").length,
    projectsWithoutTasks: recommendations.filter(item => item.kind === "PROJECT").length,
    totalSuggestions: recommendations.length,
  };

  return {
    counts,
    recommendations: recommendations.slice(0, 7).map(({ score, ...item }) => item),
    methodology: "Regole deterministiche: revisioni con data superata, attività aperte registrate da almeno 14 giorni e progetti senza attività. L'ordine è operativo, non misura il valore personale o strategico.",
    coverage: { projectsAnalyzed: projects.length, tasksAnalyzed: tasks.length, decisionsAnalyzed: decisions.length },
  };
}
