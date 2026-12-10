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
