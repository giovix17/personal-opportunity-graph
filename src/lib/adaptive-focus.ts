export type AdaptiveFocusKind = "DECISION" | "TASK" | "PROJECT";
export type AdaptiveFocusCandidate = {
  id: string;
  kind: AdaptiveFocusKind;
  title: string;
  detail: string;
  reason: string;
  destination: "mission" | "work";
  ageDays: number | null;
};

export type PlannedFocusItem = AdaptiveFocusCandidate & { minutes: number };

const DEFAULT_MINUTES: Record<AdaptiveFocusKind, number> = {
  DECISION: 25,
  TASK: 40,
  PROJECT: 30,
};

export function buildAdaptiveFocusPlan(
  candidates: AdaptiveFocusCandidate[],
  capacityMinutes: number,
  completedIds: string[] = [],
) {
  const capacity = Math.max(15, Math.min(240, Math.round(capacityMinutes / 15) * 15));
  const completed = new Set(completedIds);
  const remaining = candidates.filter(item => !completed.has(item.id));
  const plan: PlannedFocusItem[] = [];
  let allocatedMinutes = 0;

  for (const candidate of remaining) {
    const minutes = DEFAULT_MINUTES[candidate.kind];
    if (allocatedMinutes + minutes > capacity) continue;
    plan.push({ ...candidate, minutes });
    allocatedMinutes += minutes;
  }

  return {
    capacityMinutes: capacity,
    allocatedMinutes,
    remainingMinutes: capacity - allocatedMinutes,
    plan,
    deferredCount: remaining.length - plan.length,
    completedCount: completedIds.filter(id => candidates.some(item => item.id === id)).length,
    totalCandidates: candidates.length,
  };
}

export const adaptiveFocusMethodology =
  "Il piano seleziona prima le raccomandazioni già ordinate dal focus operativo. I blocchi da 25/40/30 minuti sono timebox orientativi per decisioni, attività e avvio progetti: non sono durate misurate. Le spunte valgono solo per la sessione corrente e non modificano le attività salvate.";
