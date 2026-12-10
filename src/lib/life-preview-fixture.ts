import { buildDailyBriefing, buildWeeklyReview } from "@/lib/life-proactivity";

export function buildLifePreviewFixture(date: string, timeZone: string) {
  const day = new Date(date + "T12:00:00Z");
  const isoAt = (hour: number, minute = 0) => {
    const value = new Date(day);
    value.setUTCHours(hour, minute, 0, 0);
    return value.toISOString();
  };
  const now = new Date();
  const events = [
    { id: "demo-event-1", title: "Lezione / appuntamento", description: "Impegno dimostrativo", startAt: isoAt(10, 30), endAt: isoAt(11, 30), location: "Roma", allDay: false, isToday: true },
    { id: "demo-event-2", title: "Blocco personale", description: null, startAt: isoAt(16), endAt: isoAt(17), location: null, allDay: false, isToday: true },
  ];
  const tasks = [
    { id: "demo-task-1", title: "Preparare la prossima sessione di studio", description: "Suddividere il materiale in blocchi da 25 minuti.", priority: 5, estimatedMinutes: 45, dueAt: isoAt(8), scheduledFor: isoAt(8), overdue: true, carryOver: true, carryOverCount: 2, goalTitle: "Completare gli esami" },
    { id: "demo-task-2", title: "Rivedere il piano della settimana", description: null, priority: 4, estimatedMinutes: 30, dueAt: null, scheduledFor: null, overdue: false, carryOver: false, carryOverCount: 0, goalTitle: "Migliorare la continuità" },
    { id: "demo-task-3", title: "Fare una camminata", description: null, priority: 3, estimatedMinutes: 25, dueAt: null, scheduledFor: null, overdue: false, carryOver: false, carryOverCount: 0, goalTitle: null },
  ];
  const routines = [
    { id: "demo-routine-1", title: "Allenamento o movimento", description: "", category: "HEALTH", cadence: "WEEKDAYS", weekdays: [1,2,3,4,5], targetPerWeek: 4, estimatedMinutes: 45, energy: "MEDIUM", active: true, todayLog: null },
    { id: "demo-routine-2", title: "Studio concentrato", description: "", category: "STUDY", cadence: "DAILY", weekdays: [1,2,3,4,5,6,0], targetPerWeek: 5, estimatedMinutes: 50, energy: "HIGH", active: true, todayLog: { status: "DONE" } },
    { id: "demo-routine-3", title: "Riordino rapido", description: "", category: "PERSONAL", cadence: "DAILY", weekdays: [1,2,3,4,5,6,0], targetPerWeek: 5, estimatedMinutes: 10, energy: "LOW", active: true, todayLog: null },
  ];
  const decisions = [{ id: "demo-decision-1", title: "Rivalutare una priorità personale", confidence: 3, reviewAt: isoAt(18), expectedOutcome: "Verificare se la scelta sta producendo il risultato atteso." }];
  const goals = [
    { id: "demo-goal-1", title: "Completare gli esami", description: "Avanzare con costanza.", area: "STUDY", progress: 45, targetDate: null },
    { id: "demo-goal-2", title: "Costruire una routine sostenibile", description: "", area: "PERSONAL", progress: 30, targetDate: null },
  ];
  const skills = [{ id: "demo-skill-1", name: "Excel", currentLevel: 2, targetLevel: 4, category: "BUSINESS" }, { id: "demo-skill-2", name: "Sviluppo software", currentLevel: 2, targetLevel: 4, category: "TECH" }];
  const memories = [{ id: "demo-memory-1", propertyKey: "PREFERENZA_DI_PIANIFICAZIONE", value: "Preferisce piani realistici, con poche priorità e margine per gli imprevisti.", sourceTitle: "Dato dimostrativo", lastVerifiedAt: isoAt(9), confidence: 1 }];
  const routineStats = routines.map((routine, index) => ({ id: routine.id, title: routine.title, last7: [3,4,2][index], last30: [12,16,9][index], streak: [2,4,1][index], targetPerWeek: routine.targetPerWeek }));
  const carryOverTasks = tasks.filter(task => task.carryOver).length;
  const dailyBriefing = buildDailyBriefing({
    localHour: 9,
    tasks: tasks.map(task => ({ title: task.title, dueAt: task.dueAt ? new Date(task.dueAt) : null, scheduledFor: task.scheduledFor ? new Date(task.scheduledFor) : null, carryOverCount: task.carryOverCount })),
    decisions: decisions.map(item => ({ title: item.title, reviewAt: item.reviewAt ? new Date(item.reviewAt) : null })),
    events: events.map(item => ({ title: item.title, startAt: new Date(item.startAt), allDay: item.allDay })),
    routines: routines.map(item => ({ title: item.title, todayStatus: item.todayLog?.status || null })),
    completedToday: 1,
  });
  const weeklyReview = buildWeeklyReview({ completedTasks: 8, openTasks: tasks.length, carryOverTasks, routineProgress: routineStats, reviewedDecisions: 2, activeGoals: goals.length });
  return {
    date, timeZone, previewMode: true, readOnly: true, generatedAt: now.toISOString(),
    metrics: { openLifeTasks: tasks.length, carryOverTasks, oldOpenProjectTasks: 2, eventsToday: events.length, dueDecisions: decisions.length, activeGoals: goals.length, routinesDue: routines.length, routinesDone: 1 },
    tasks,
    projectTasks: [{ id: "demo-project-task-1", title: "Rifinire una funzionalità", projectId: "demo-project", projectName: "Personal Intelligence System", ageDays: 9 }],
    events, routines, routineStats, goals, skills, decisions, memories,
    dailyPlan: {
      id: "demo-plan", energy: "MEDIUM", availableMinutes: 240, startTime: "09:00",
      schedule: [
        { kind: "TASK", id: "demo-task-1", title: "Preparare la prossima sessione di studio", start: "09:00", end: "09:45", durationMinutes: 45, reason: "Attività da recuperare e con priorità alta.", fixed: false },
        { kind: "BREAK", id: "demo-break-1", title: "Pausa", start: "09:45", end: "09:55", durationMinutes: 10, reason: "Recupera attenzione.", fixed: false },
        { kind: "EVENT", id: "demo-event-1", title: "Lezione / appuntamento", start: "10:30", end: "11:30", durationMinutes: 60, reason: "Impegno già presente in agenda.", fixed: true },
        { kind: "ROUTINE", id: "demo-routine-3", title: "Riordino rapido", start: "11:40", end: "11:50", durationMinutes: 10, reason: "Routine breve adatta a energia bassa.", fixed: false },
      ],
    },
    dailyBriefing, weeklyReview,
  };
}
