export type DecisionCriterion = "alignment" | "impact" | "feasibility" | "reversibility";
export type DecisionAlternative = {
  id: string;
  name: string;
  scores: Record<DecisionCriterion, number>;
};
export type DecisionWeights = Record<DecisionCriterion, number>;

export const decisionCriteria: { id: DecisionCriterion; label: string; description: string }[] = [
  { id: "alignment", label: "Coerenza", description: "Quanto è coerente con i tuoi obiettivi e valori?" },
  { id: "impact", label: "Impatto", description: "Quanto valore potrebbe generare se funzionasse?" },
  { id: "feasibility", label: "Fattibilità", description: "Quanto è realistico realizzarla con le risorse attuali?" },
  { id: "reversibility", label: "Reversibilità", description: "Quanto è facile correggere o annullare la scelta?" },
];

export const defaultDecisionWeights: DecisionWeights = {
  alignment: 5,
  impact: 4,
  feasibility: 4,
  reversibility: 2,
};

export function scoreDecisionAlternatives(
  alternatives: DecisionAlternative[],
  weights: DecisionWeights,
) {
  const totalWeight = decisionCriteria.reduce((sum, criterion) => sum + Math.max(0, weights[criterion.id]), 0);
  if (totalWeight === 0) return alternatives.map(alternative => ({ ...alternative, score: 0 }));
  return alternatives.map(alternative => {
    const weighted = decisionCriteria.reduce(
      (sum, criterion) => sum + Math.max(1, Math.min(5, alternative.scores[criterion.id])) * Math.max(0, weights[criterion.id]),
      0,
    );
    return { ...alternative, score: Math.round((weighted / totalWeight) * 20 * 10) / 10 };
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "it"));
}

export const decisionSimulatorMethodology =
  "Punteggio = media ponderata dei voti inseriti (1–5), riportata su 100. Pesi e valutazioni sono giudizi soggettivi: il risultato organizza il confronto, non predice quale alternativa avrà successo. La reversibilità misura quanto è facile correggere la scelta, non quanto è desiderabile.";


export type DecisionScenario = {
  id: string;
  label: string;
  description: string;
  weights: DecisionWeights;
};

const robustnessScenarios: DecisionScenario[] = [
  {
    id: "balanced",
    label: "Equilibrato",
    description: "Tutti i criteri hanno lo stesso peso.",
    weights: { alignment: 3, impact: 3, feasibility: 3, reversibility: 3 },
  },
  {
    id: "impact",
    label: "Impatto prima di tutto",
    description: "Privilegia il valore potenziale generato.",
    weights: { alignment: 2, impact: 5, feasibility: 3, reversibility: 2 },
  },
  {
    id: "feasibility",
    label: "Esecuzione realistica",
    description: "Privilegia fattibilità e risorse disponibili.",
    weights: { alignment: 2, impact: 2, feasibility: 5, reversibility: 3 },
  },
  {
    id: "alignment",
    label: "Coerenza personale",
    description: "Privilegia obiettivi e valori dichiarati.",
    weights: { alignment: 5, impact: 3, feasibility: 2, reversibility: 2 },
  },
  {
    id: "reversibility",
    label: "Rischio contenuto",
    description: "Privilegia la facilità di correggere la scelta.",
    weights: { alignment: 2, impact: 2, feasibility: 3, reversibility: 5 },
  },
];

export function analyzeDecisionRobustness(alternatives: DecisionAlternative[]) {
  const scenarios = robustnessScenarios.map(scenario => {
    const ranking = scoreDecisionAlternatives(alternatives, scenario.weights);
    return {
      id: scenario.id,
      label: scenario.label,
      description: scenario.description,
      winnerId: ranking[0]?.id ?? null,
      winnerName: ranking[0]?.name ?? null,
      winnerScore: ranking[0]?.score ?? null,
      ranking: ranking.map((item, index) => ({
        id: item.id,
        name: item.name,
        score: item.score,
        rank: index + 1,
      })),
    };
  });

  const summaries = alternatives.map(alternative => {
    const appearances = scenarios.flatMap(scenario => scenario.ranking.filter(item => item.id === alternative.id));
    const wins = scenarios.filter(scenario => scenario.winnerId === alternative.id).length;
    const averageScore = appearances.length
      ? Math.round((appearances.reduce((sum, item) => sum + item.score, 0) / appearances.length) * 10) / 10
      : 0;
    const averageRank = appearances.length
      ? Math.round((appearances.reduce((sum, item) => sum + item.rank, 0) / appearances.length) * 10) / 10
      : null;
    return {
      id: alternative.id,
      name: alternative.name,
      wins,
      scenarios: scenarios.length,
      winRate: scenarios.length ? Math.round((wins / scenarios.length) * 100) : 0,
      averageScore,
      averageRank,
      robustness: wins === scenarios.length && scenarios.length > 0
        ? "ROBUST" as const
        : wins >= Math.ceil(scenarios.length * 0.6)
          ? "FREQUENT" as const
          : "SENSITIVE" as const,
    };
  }).sort((a, b) => b.wins - a.wins || (a.averageRank ?? Infinity) - (b.averageRank ?? Infinity) || b.averageScore - a.averageScore);

  const distinctWinners = new Set(scenarios.map(scenario => scenario.winnerId).filter(Boolean)).size;
  return {
    scenarios,
    summaries,
    distinctWinners,
    winnerChanges: Math.max(0, distinctWinners - 1),
    scenarioCount: scenarios.length,
  };
}

export const decisionRobustnessMethodology =
  "La robustez è verificata ricalcolando le stesse valutazioni con cinque profili di pesi plausibili. Non sono probabilità, previsioni o scenari esaustivi: servono a mostrare quanto la classifica dipenda dalle priorità assegnate. Un vincitore stabile resta primo in tutti i profili testati.";
