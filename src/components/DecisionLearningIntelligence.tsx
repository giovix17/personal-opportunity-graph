"use client";

import { useEffect, useState } from "react";
import { BrainCircuit, CalendarCheck, ChartNoAxesColumn, CircleAlert, RefreshCw, Sparkles } from "lucide-react";

type LearningData = {
  totals: {
    decisions: number; reviewed: number; open: number; due: number;
    scheduledOpen: number; unscheduledOpen: number; withOutcome: number; withLearning: number;
    reviewCoverage: number; learningCaptureRate: number; outcomeCaptureRate: number;
  };
  confidenceDistribution: Array<{ level: number; count: number }>;
  interpretation: string;
  coverage: { analyzed: number; total: number; truncated: boolean };
};

export function DecisionLearningIntelligence({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [data, setData] = useState<LearningData | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/intelligence/decision-learning", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Analisi non disponibile.");
      setData(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analisi non disponibile.");
    } finally { setBusy(false); }
  }

  useEffect(() => { void load(); }, []);

  return (
    <section className="rounded-3xl border p-5 md:p-6 space-y-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest" style={{ color: "var(--accent)" }}><BrainCircuit size={14}/> DECISION LEARNING LOOP</div>
          <h3 className="mt-2 text-lg font-semibold" style={{ color: "var(--text)" }}>Le decisioni diventano esperienza documentata</h3>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Misura la qualità della documentazione e della revisione, non il valore o la correttezza delle tue scelte.</p>
        </div>
        <button onClick={load} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text)" }}><RefreshCw size={13} className={busy ? "animate-spin" : ""}/>{busy ? "Analisi…" : "Aggiorna"}</button>
      </div>
      {error && <p className="text-sm" style={{ color: "var(--danger, #dc6868)" }}>{error}</p>}
      {busy && !data && <div className="h-28 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Decisioni registrate", data.totals.decisions],
            ["Riesaminate", data.totals.reviewed],
            ["Revisioni in ritardo", data.totals.due],
            ["Apprendimenti annotati", data.totals.withLearning],
          ].map(([label, value]) => <div key={label} className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</div><div className="mt-2 text-2xl font-semibold tabular-nums" style={{ color: "var(--text)" }}>{value}</div></div>)}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--text)" }}><CalendarCheck size={14}/> Completezza del ciclo</div>
            {[
              ["Decisioni riesaminate", data.totals.reviewCoverage],
              ["Esito registrato dopo la revisione", data.totals.outcomeCaptureRate],
              ["Apprendimento registrato", data.totals.learningCaptureRate],
            ].map(([label, value]) => <div key={label} className="mb-3 last:mb-0"><div className="mb-1 flex justify-between gap-2 text-[11px]"><span style={{ color: "var(--text-muted)" }}>{label}</span><strong>{value}%</strong></div><div className="h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: value + "%", background: "var(--accent)" }}/></div></div>)}
          </div>
          <div className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--text)" }}><ChartNoAxesColumn size={14}/> Confidenza dichiarata nelle decisioni riesaminate</div>
            <div className="space-y-2">{data.confidenceDistribution.map(item => <div key={item.level} className="flex items-center gap-2 text-[11px]"><span className="w-12" style={{ color: "var(--text-muted)" }}>{item.level}/5</span><div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: (data.totals.reviewed ? item.count / data.totals.reviewed * 100 : 0) + "%", background: "var(--accent)" }}/></div><span className="w-5 text-right tabular-nums">{item.count}</span></div>)}</div>
            <p className="mt-3 text-[10px]" style={{ color: "var(--text-muted)" }}>Distribuzione descrittiva, non punteggio di accuratezza.</p>
          </div>
        </div>
        {(data.totals.due > 0 || data.totals.unscheduledOpen > 0) && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="flex items-start gap-2"><CircleAlert size={15} className="mt-0.5" style={{ color: "var(--accent)" }}/><div className="text-xs" style={{ color: "var(--text)" }}>{data.totals.due > 0 ? data.totals.due + " decisioni hanno una revisione prevista già scaduta. " : ""}{data.totals.unscheduledOpen > 0 ? data.totals.unscheduledOpen + " decisioni aperte non hanno una data di revisione." : ""}</div></div><button onClick={() => onNavigate("mission")} className="text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri Mission Control <Sparkles size={12} className="ml-1 inline"/></button></div>}
        {data.coverage.truncated && <p className="text-xs" style={{ color: "var(--text-muted)" }}>Analisi limitata agli ultimi {data.coverage.analyzed} record su {data.coverage.total}.</p>}
        <p className="border-t pt-3 text-[10px] leading-relaxed" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{data.interpretation}</p>
      </>}
    </section>
  );
}
