export type DecisionSignal = {
  status: string;
  reviewAt?: Date | string | null;
  confidence: number;
  expectedOutcome: string;
  actualOutcome?: string | null;
};

export function getDecisionReviewState(decision: DecisionSignal, now = new Date()) {
  if (decision.status === "REVIEWED") return "reviewed" as const;
  if (!decision.reviewAt) return "scheduled" as const;
  const date = decision.reviewAt instanceof Date ? decision.reviewAt : new Date(decision.reviewAt);
  if (!Number.isFinite(date.getTime())) return "unscheduled" as const;
  return date.getTime() <= now.getTime() ? "due" as const : "scheduled" as const;
}

export function scoreDecisionReflection(decision: DecisionSignal, now = new Date()) {
  const state = getDecisionReviewState(decision, now);
  const confidence = Math.max(1, Math.min(5, Number.isFinite(decision.confidence) ? decision.confidence : 3));
  const calibrationWeight = (6 - confidence) / 5;
  const urgency = state === "due" ? 1 : state === "scheduled" ? 0.35 : 0;
  const hasOutcome = Boolean(decision.actualOutcome?.trim());
  return Math.round((urgency * 70 + calibrationWeight * 20 + (hasOutcome ? 10 : 0)) * 10) / 10;
}
