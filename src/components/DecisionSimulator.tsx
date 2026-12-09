"use client";

import { useMemo, useState } from "react";
import { ArrowUp, Plus, RotateCcw, Scale, ShieldCheck, Shuffle, Sparkles, Trash2 } from "lucide-react";
import {
  analyzeDecisionRobustness, decisionCriteria, decisionRobustnessMethodology, decisionSimulatorMethodology, defaultDecisionWeights,
  scoreDecisionAlternatives, type DecisionAlternative, type DecisionCriterion, type DecisionWeights,
} from "@/lib/decision-simulator";

const makeAlternative = (index: number): DecisionAlternative => ({
  id: `alternative-${index}-${Date.now()}`,
  name: `Alternativa ${String.fromCharCode(65 + index)}`,
  scores: { alignment: 3, impact: 3, feasibility: 3, reversibility: 3 },
});

export function DecisionSimulator() {
  const [alternatives, setAlternatives] = useState<DecisionAlternative[]>([makeAlternative(0), makeAlternative(1)]);
  const [weights, setWeights] = useState<DecisionWeights>(defaultDecisionWeights);
  const ranked = useMemo(() => scoreDecisionAlternatives(alternatives, weights), [alternatives, weights]);
  const robustness = useMemo(() => analyzeDecisionRobustness(alternatives), [alternatives]);
  const top = ranked[0];
  const runnerUp = ranked[1];
  const gap = top && runnerUp ? Math.round((top.score - runnerUp.score) * 10) / 10 : 0;

  const updateAlternative = (id: string, update: (item: DecisionAlternative) => DecisionAlternative) => {
    setAlternatives(current => current.map(item => item.id === id ? update(item) : item));
  };
  const reset = () => {
    setAlternatives([makeAlternative(0), makeAlternative(1)]);
    setWeights(defaultDecisionWeights);
  };

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="decision-simulator-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Scale size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>DECISION INTELLIGENCE</div><h3 id="decision-simulator-title" className="mt-1 text-lg font-semibold">Simulatore di alternative</h3><p className="mt-1 max-w-2xl text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>Confronta fino a quattro possibilità usando criteri espliciti. Modifica i pesi in base a ciò che conta davvero nella scelta.</p></div>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border)" }}><RotateCcw size={13}/> Ripristina</button>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {decisionCriteria.map(criterion => <div key={criterion.id} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}>
          <div className="flex items-center justify-between gap-2"><label htmlFor={`weight-${criterion.id}`} className="text-xs font-semibold">{criterion.label}</label><span className="text-xs font-semibold tabular-nums" style={{ color: "var(--accent)" }}>{weights[criterion.id]}/5</span></div>
          <p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{criterion.description}</p>
          <input id={`weight-${criterion.id}`} aria-label={`Peso ${criterion.label}`} type="range" min={0} max={5} value={weights[criterion.id]} onChange={event => setWeights(current => ({ ...current, [criterion.id]: Number(event.target.value) }))} className="mt-2 w-full accent-[var(--accent)]"/>
        </div>)}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-sm font-semibold">Le alternative</h4><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Valuta ciascuna dimensione da 1 (bassa) a 5 (alta).</p></div><button type="button" onClick={() => setAlternatives(current => current.length < 4 ? [...current, makeAlternative(current.length)] : current)} disabled={alternatives.length >= 4} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-40" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Plus size={13}/> Aggiungi alternativa</button></div>

      <div className="mt-3 space-y-3">
        {alternatives.map((alternative, index) => <article key={alternative.id} className="rounded-2xl border p-3 md:p-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}>{String.fromCharCode(65 + index)}</span><input aria-label={`Nome alternativa ${index + 1}`} maxLength={100} value={alternative.name} onChange={event => updateAlternative(alternative.id, item => ({ ...item, name: event.target.value }))} className="min-w-0 flex-1 rounded-lg border bg-transparent px-2 py-1.5 text-sm font-semibold" style={{ borderColor: "var(--border)" }}/><button type="button" onClick={() => setAlternatives(current => current.length > 2 ? current.filter(item => item.id !== alternative.id) : current)} disabled={alternatives.length <= 2} aria-label={`Rimuovi ${alternative.name}`} className="rounded-lg p-2 disabled:opacity-20" style={{ color: "var(--text-muted)" }}><Trash2 size={14}/></button></div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {decisionCriteria.map(criterion => <div key={criterion.id}><div className="mb-1 flex justify-between gap-2"><label htmlFor={`score-${alternative.id}-${criterion.id}`} className="text-[10px]" style={{ color: "var(--text-muted)" }}>{criterion.label}</label><span className="text-[10px] font-semibold tabular-nums">{alternative.scores[criterion.id]}/5</span></div><input id={`score-${alternative.id}-${criterion.id}`} aria-label={`${alternative.name}: ${criterion.label}`} type="range" min={1} max={5} value={alternative.scores[criterion.id]} onChange={event => updateAlternative(alternative.id, item => ({ ...item, scores: { ...item.scores, [criterion.id]: Number(event.target.value) } }))} className="w-full accent-[var(--accent)]"/></div>)}
          </div>
        </article>)}
      </div>

      <div className="mt-5 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}>
        <div className="flex items-center gap-2"><Sparkles size={15} style={{ color: "var(--accent)" }}/><h4 className="text-xs font-semibold">Risultato del confronto</h4></div>
        {top && <div className="mt-3 flex flex-wrap items-end justify-between gap-3"><div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>PUNTEGGIO PIÙ ALTO</div><div className="mt-1 text-lg font-semibold">{top.name.trim() || "Alternativa senza nome"}</div><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{runnerUp ? `Distacco dalla seconda: ${gap} punti` : "Aggiungi un'altra alternativa per confrontare i risultati."}</p></div><div className="text-3xl font-semibold tabular-nums" style={{ color: "var(--accent)" }}>{top.score}<span className="text-xs font-normal">/100</span></div></div>}
        <div className="mt-4 space-y-2">{ranked.map((item, index) => <div key={item.id} className="flex items-center gap-2"><span className="w-5 text-[10px]" style={{ color: "var(--text-muted)" }}>#{index + 1}</span><span className="min-w-0 flex-1 truncate text-xs">{item.name.trim() || "Alternativa senza nome"}</span><div className="h-1.5 w-24 overflow-hidden rounded-full" style={{ background: "var(--border)" }}><div className="h-full rounded-full" style={{ width: `${item.score}%`, background: "var(--accent)" }}/></div><span className="w-10 text-right text-xs font-semibold tabular-nums">{item.score}</span></div>)}</div>
        {runnerUp && gap < 5 && <p className="mt-3 flex items-start gap-2 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}><ArrowUp size={12}/> Le prime alternative sono molto vicine: il risultato non suggerisce un vincitore netto. Potrebbe essere utile raccogliere altre informazioni.</p>}
      </div>
      <div className="mt-5 rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2"><ShieldCheck size={16} style={{ color: "var(--accent)" }}/><div><h4 className="text-sm font-semibold">Robustezza della scelta</h4><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>La classifica regge se cambiano le priorità?</p></div></div>
          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Shuffle size={11}/>{robustness.distinctWinners} {robustness.distinctWinners === 1 ? "vincitore" : "vincitori"} nei test</span>
        </div>
        {robustness.summaries.length > 0 && <div className="mt-4 space-y-2">
          {robustness.summaries.map((item, index) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl p-3" style={{ background: "var(--surface-soft)" }}>
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-semibold" style={{ color: "var(--text-muted)" }}>#{index + 1}</span><span className="truncate text-xs font-semibold">{item.name.trim() || "Alternativa senza nome"}</span>{item.robustness === "ROBUST" && <span className="rounded-full px-2 py-0.5 text-[9px] font-semibold" style={{ background: "var(--card)", color: "var(--accent)" }}>STABILE</span>}</div><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{item.wins}/{item.scenarios} scenari al primo posto · posizione media {item.averageRank ?? "—"}</p></div>
            <div className="text-right"><div className="text-sm font-semibold tabular-nums">{item.averageScore}</div><div className="text-[9px]" style={{ color: "var(--text-muted)" }}>media /100</div></div>
          </div>)}
        </div>}
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {robustness.scenarios.map(scenario => <div key={scenario.id} className="rounded-xl border p-3" style={{ borderColor: "var(--border)" }}><div className="text-[10px] font-semibold">{scenario.label}</div><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{scenario.description}</p><div className="mt-2 text-xs font-semibold">{scenario.winnerName?.trim() || "Nessun vincitore"}</div><div className="text-[10px] tabular-nums" style={{ color: "var(--text-muted)" }}>{scenario.winnerScore === null ? "—" : `${scenario.winnerScore}/100`}</div></div>)}
        </div>
        {robustness.distinctWinners > 1 && <p className="mt-3 flex items-start gap-2 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}><ArrowUp size={12}/> Il primo posto cambia al variare delle priorità: prima di decidere, verifica quale criterio stai sottovalutando e quali informazioni potrebbero ridurre l'incertezza.</p>}
        <p className="mt-3 border-t pt-3 text-[10px] leading-5" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{decisionRobustnessMethodology}</p>
      </div>
      <p className="mt-4 border-t pt-3 text-[10px] leading-5" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{decisionSimulatorMethodology} Tutte le modifiche restano in questa sessione del browser: non vengono salvate né inviate a servizi esterni.</p>
    </div>
  </section>;
}
