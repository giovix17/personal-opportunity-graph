export type PortfolioProject = {
  id: string;
  name: string;
  status: string;
  blueprint: string | null;
  updatedAt: Date | string;
};
export type PortfolioTask = {
  id: string;
  projectId: string;
  title: string;
  completed: boolean;
  createdAt: Date | string;
};

function validMilestones(blueprint: string | null): string[] {
  if (!blueprint) return [];
  try {
    const parsed: unknown = JSON.parse(blueprint);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [];
    const milestones = (parsed as Record<string, unknown>).milestones;
    return Array.isArray(milestones)
      ? milestones.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function daysBetween(from: Date | string, now: Date): number | null {
  const date = from instanceof Date ? from : new Date(from);
  if (!Number.isFinite(date.getTime())) return null;
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / 86_400_000));
}

export function buildPortfolioIntelligence(
  projects: PortfolioProject[],
  tasks: PortfolioTask[],
  now = new Date(),
) {
  const projectsById = new Map(projects.map(project => [project.id, project]));
  const tasksByProject = new Map<string, PortfolioTask[]>();
  const orphanTasks = tasks.filter(task => !projectsById.has(task.projectId));
  for (const task of tasks) {
    if (!projectsById.has(task.projectId)) continue;
    const group = tasksByProject.get(task.projectId) ?? [];
    group.push(task);
    tasksByProject.set(task.projectId, group);
  }

  const items = projects.map(project => {
    const projectTasks = tasksByProject.get(project.id) ?? [];
    const openTasks = projectTasks.filter(task => !task.completed);
    const completedTasks = projectTasks.length - openTasks.length;
    const milestones = validMilestones(project.blueprint);
    const isCompleted = project.status === "COMPLETED";
    const state = isCompleted
      ? "COMPLETED"
      : openTasks.length > 0
        ? "READY_TO_EXECUTE"
        : projectTasks.length > 0
          ? "REVIEW_COMPLETION"
          : "NEEDS_FIRST_TASK";
    const oldestOpenTask = [...openTasks].sort((a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    )[0] ?? null;

    return {
      id: project.id,
      name: project.name,
      status: project.status,
      state,
      totalTasks: projectTasks.length,
      openTasks: openTasks.length,
      completedTasks,
      completionPercent: projectTasks.length ? Math.round((completedTasks / projectTasks.length) * 100) : 0,
      hasPlan: milestones.length > 0,
      milestoneCount: milestones.length,
      daysSinceUpdate: daysBetween(project.updatedAt, now),
      nextRecordedTask: oldestOpenTask ? { id: oldestOpenTask.id, title: oldestOpenTask.title } : null,
    };
  });

  const activeItems = items.filter(item => item.state !== "COMPLETED");
  const totals = {
    projects: projects.length,
    activeProjects: activeItems.length,
    completedProjects: items.length - activeItems.length,
    projectsReadyToExecute: items.filter(item => item.state === "READY_TO_EXECUTE").length,
    projectsNeedingFirstTask: items.filter(item => item.state === "NEEDS_FIRST_TASK").length,
    projectsToReview: items.filter(item => item.state === "REVIEW_COMPLETION").length,
    openTasks: tasks.filter(task => !task.completed && projectsById.has(task.projectId)).length,
    completedTasks: tasks.filter(task => task.completed && projectsById.has(task.projectId)).length,
    orphanTasks: orphanTasks.length,
  };

  const recommendations = [
    ...(totals.projectsToReview ? [{
      kind: "REVIEW_COMPLETION",
      title: "Verifica i progetti senza attività aperte",
      detail: `${totals.projectsToReview} progetti non completati hanno tutte le attività registrate concluse. Valuta se chiuderli o aggiungere il prossimo passo.`,
    }] : []),
    ...(totals.projectsNeedingFirstTask ? [{
      kind: "NEEDS_FIRST_TASK",
      title: "Scomponi i progetti ancora senza attività",
      detail: `${totals.projectsNeedingFirstTask} progetti attivi non hanno attività registrate. Definisci un primo passo osservabile.`,
    }] : []),
    ...(totals.orphanTasks ? [{
      kind: "ORPHAN_TASKS",
      title: "Controlla alcune attività senza progetto",
      detail: `${totals.orphanTasks} attività fanno riferimento a un progetto non presente. I dati non sono stati modificati.`,
    }] : []),
  ];

  return {
    totals,
    items: items.sort((a, b) =>
      (a.state === "COMPLETED" ? 1 : 0) - (b.state === "COMPLETED" ? 1 : 0) ||
      (b.openTasks - a.openTasks) ||
      a.name.localeCompare(b.name)
    ),
    recommendations,
    methodology: "Stato operativo ricavato da progetti e attività registrati. Non misura il valore strategico dei progetti e non presume scadenze.",
  };
}
