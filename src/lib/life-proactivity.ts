export type BriefingTask = {
  title: string;
  dueAt: Date | null;
  scheduledFor: Date | null;
  carryOverCount: number;
};
export type BriefingDecision = { title: string; reviewAt: Date | null };
export type BriefingEvent = { title: string; startAt: Date; allDay: boolean };
export type BriefingRoutine = { title: string; todayStatus: string | null };
export type RoutineProgress = { title: string; last7: number; targetPerWeek: number };

export function buildDailyBriefing(input: {
  localHour: number;
  tasks: BriefingTask[];
  decisions: BriefingDecision[];
  events: BriefingEvent[];
  routines: BriefingRoutine[];
  completedToday: number;
}) {
  const overdue = input.tasks.filter(task => task.dueAt && task.dueAt.getTime() < Date.now());
  const carried = input.tasks.filter(task => task.scheduledFor && task.scheduledFor.getTime() < Date.now());
  const unfinishedRoutines = input.routines.filter(routine => routine.todayStatus !== "DONE");
  const nextEvent = input.events.filter(event => event.startAt.getTime() >= Date.now()).sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0];
  const evening = input.localHour >= 18;
  const morning = input.localHour < 12;
  const signals: Array<{ tone: "warning" | "info" | "success"; title: string; detail: string }> = [];

  if (overdue.length) signals.push({ tone: "warning", title: overdue.length + " attività scadute", detail: "Rivaluta cosa recuperare oggi e cosa riprogrammare: non serve affrontare tutto insieme." });
  if (carried.length) signals.push({ tone: "warning", title: carried.length + " attività da recuperare", detail: "Sono rimaste indietro. Il piano le considera, ma puoi scegliere di ridurne la priorità." });
  if (input.decisions.length) signals.push({ tone: "info", title: input.decisions.length + " decisioni da rivedere", detail: input.decisions.slice(0, 2).map(item => item.title).join(" · ") });
  if (nextEvent) signals.push({ tone: "info", title: "Prossimo impegno: " + nextEvent.title, detail: nextEvent.allDay ? "Impegno per l'intera giornata." : "Lascia spazio prima e dopo l'appuntamento." });
  if (unfinishedRoutines.length) signals.push({ tone: "info", title: unfinishedRoutines.length + " routine ancora da gestire", detail: unfinishedRoutines.slice(0, 2).map(item => item.title).join(" · ") });
  if (!signals.length) signals.push({ tone: "success", title: "Nessuna urgenza evidente", detail: "Puoi usare il tempo disponibile per un obiettivo importante o per recuperare energie." });

  return {
    period: evening ? "EVENING" : morning ? "MORNING" : "DAY",
    headline: evening ? "Facciamo il punto, senza giudicarci." : morning ? "Scegli poche cose che contano davvero." : "Ricalibriamo il resto della giornata.",
    subtitle: evening
      ? "Hai completato " + input.completedToday + " attività oggi. Domani non deve diventare una punizione per quello che è rimasto."
      : morning
        ? "Parti dalle priorità reali, lascia margine agli imprevisti e non riempire ogni minuto."
        : "Il piano può cambiare: proteggi gli impegni fissi e scegli il prossimo passo fattibile.",
    reflectionPrompt: evening
      ? "Qual è una cosa che ha funzionato oggi e una che vuoi rendere più semplice domani?"
      : morning
        ? "Se oggi riuscissi a completare una sola cosa importante, quale renderebbe la giornata utile?"
        : "Cosa puoi realisticamente concludere prima del prossimo impegno?",
    signals,
    suggestedAction: overdue.length || carried.length
      ? "Scegli una sola attività rimasta indietro e riducila al prossimo passo concreto."
      : input.decisions.length
        ? "Dedica 15 minuti alla decisione più vicina alla revisione."
        : unfinishedRoutines.length
          ? "Se hai energia, completa una routine breve; altrimenti registrala come saltata."
          : "Dedica il prossimo blocco libero al tuo obiettivo più importante.",
  };
}

export function buildWeeklyReview(input: {
  completedTasks: number;
  openTasks: number;
  carryOverTasks: number;
  routineProgress: RoutineProgress[];
  reviewedDecisions: number;
  activeGoals: number;
}) {
  const routineTarget = input.routineProgress.reduce((sum, routine) => sum + routine.targetPerWeek, 0);
  const routineDone = input.routineProgress.reduce((sum, routine) => sum + Math.min(routine.last7, routine.targetPerWeek), 0);
  const routineRate = routineTarget ? Math.round((routineDone / routineTarget) * 100) : null;
  const observations: string[] = [];
  if (input.completedTasks) observations.push("Hai completato " + input.completedTasks + " attività personali.");
  if (input.carryOverTasks) observations.push(input.carryOverTasks + " attività risultano ancora da recuperare: rivedine il carico prima di aggiungerne altre.");
  if (routineRate !== null) observations.push("Le routine hanno raggiunto il " + routineRate + "% del target settimanale aggregato.");
  if (input.reviewedDecisions) observations.push("Hai registrato " + input.reviewedDecisions + " revisioni decisionali.");
  if (!observations.length) observations.push("Non ci sono ancora abbastanza registrazioni per valutare la settimana: inizia con un'attività e una routine.");
  return {
    completedTasks: input.completedTasks,
    openTasks: input.openTasks,
    carryOverTasks: input.carryOverTasks,
    reviewedDecisions: input.reviewedDecisions,
    activeGoals: input.activeGoals,
    routineRate,
    observations,
    nextWeekSuggestion: input.carryOverTasks > input.completedTasks
      ? "Riduci il numero di impegni e scegli un recupero prioritario."
      : routineRate !== null && routineRate < 60
        ? "Abbassa temporaneamente la frequenza delle routine per renderle sostenibili."
        : "Mantieni ciò che sta funzionando e collega un piccolo passo a un obiettivo attivo.",
  };
}
