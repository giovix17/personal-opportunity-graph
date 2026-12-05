export type LearningDecision = {
  status: string;
  confidence: number;
  reviewAt: Date | string | null;
  reviewedAt: Date | string | null;
  actualOutcome: string | null;
  learning: string | null;
};

export function buildDecisionLearning(decisions: LearningDecision[], now = new Date()) {
  const reviewed = decisions.filter(item => item.status === "REVIEWED");
  const open = decisions.filter(item => item.status === "OPEN");
  const due = open.filter(item => {
    if (!item.reviewAt) return false;
    const date = item.reviewAt instanceof Date ? item.reviewAt : new Date(item.reviewAt);
    return Number.isFinite(date.getTime()) && date.getTime() <= now.getTime();
  });
  const withOutcome = reviewed.filter(item => Boolean(item.actualOutcome?.trim()));
  const withLearning = reviewed.filter(item => Boolean(item.learning?.trim()));
  const confidenceDistribution = [1, 2, 3, 4, 5].map(level => ({
    level,
    count: reviewed.filter(item => Math.max(1, Math.min(5, Math.round(item.confidence))) === level).length,
  }));
  const scheduledOpen = open.filter(item => Boolean(item.reviewAt)).length;
  const unscheduledOpen = open.length - scheduledOpen;
  const percentage = (value: number, total: number) => total ? Math.round((value / total) * 100) : 0;

  return {
    totals: {
      decisions: decisions.length,
      reviewed: reviewed.length,
      open: open.length,
      due: due.length,
      scheduledOpen,
      unscheduledOpen,
      withOutcome: withOutcome.length,
      withLearning: withLearning.length,
      reviewCoverage: percentage(reviewed.length, decisions.length),
      learningCaptureRate: percentage(withLearning.length, reviewed.length),
      outcomeCaptureRate: percentage(withOutcome.length, reviewed.length),
    },
    confidenceDistribution,
    interpretation: "Misura quanto il processo decisionale viene documentato e riesaminato. Non misura se le decisioni siano state giuste né se gli esiti dipendano soltanto dalla scelta.",
  };
}
