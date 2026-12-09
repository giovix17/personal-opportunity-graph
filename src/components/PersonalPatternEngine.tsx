"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, BrainCircuit, Clock3, RefreshCw, ShieldCheck, Target, TrendingUp } from "lucide-react";

type Pattern = { id: string; title: string; kind: string; summary: string; metric: number | null; metricLabel: string; evidence: string[]; sampleSize: number; confidence: "limitata" | "media" | "alta"; caveat: string };
type PatternData = {
  patterns: Pattern[];
  timeline: { week: string; label: string; count: number }[];
  activity: { events: number; decisionReviews: number; notes: number; projectsCreated: number };
  opportunityStatuses: { status: string; count: number }[];
  generatedAt: string;
  methodology: string;
};
const icons = [BrainCircuit, Target, TrendingUp, ShieldCheck];

export function PersonalPatternEngine() {
  const [data, setData] = useState<PatternData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/intelligence/patterns", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Analisi non disponibile.");
      setData(body as PatternData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analisi non disponibile.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const maxActivity = Math.max(1, ...(data?.timeline.map(item => item.count) || [1]));

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="personal-pattern-engine-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Activity size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>BEHAVIORAL PATTERN INTELLIGENCE</div><h3 id="personal-pattern-engine-title" className="mt-1 text-lg font-semibold">I pattern che emergono dai tuoi dati</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Frequenze, continuità e segnali osservabili. Nessuna diagnosi o inferenza psicologica.</p></div>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>Aggiorna</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{error}</p>}
      {loading && !data && <div className="mt-5 h-48 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {!loading && data && data.patterns.length === 0 && <div className="mt-5 rounded-2xl p-5 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non ci sono ancora dati sufficienti per individuare pattern affidabili. Continua a registrare decisioni, attività, progetti e fatti verificati: l'analisi si aggiornerà automaticamente.</div>}
      {data && data.patterns.length > 0 && <>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {data.patterns.map((pattern, index) => {
            const Icon = icons[index % icons.length];
            return <article key={pattern.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Icon size={16}/></span><div className="min-w-0"><h4 className="text-sm font-semibold">{pattern.title}</h4><p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>{pattern.kind}</p></div></div>
                <span className="shrink-0 rounded-full px-2 py-1 text-[10px] font-medium" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Campione {pattern.confidence}</span>
              </div>
              <p className="mt-3 text-sm leading-6">{pattern.summary}</p>
              {pattern.metric !== null && <div className="mt-3"><div className="flex items-baseline justify-between gap-2"><strong className="text-2xl tabular-nums">{pattern.metric}%</strong><span className="text-[10px] text-right" style={{ color: "var(--text-muted)" }}>{pattern.metricLabel}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pattern.metric))}%`, background: "var(--accent)" }}/></div></div>}
              <ul className="mt-3 space-y-1">{pattern.evidence.map(item => <li key={item} className="text-xs" style={{ color: "var(--text-muted)" }}>• {item}</li>)}</ul>
              <p className="mt-3 border-t pt-3 text-[11px] leading-5" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{pattern.caveat}</p>
            </article>;
          })}
        </div>
        <div className="mt-4 rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
          <div className="flex items-center justify-between gap-3"><div><h4 className="text-sm font-semibold">Attività registrata · ultime 13 settimane</h4><p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>Eventi memoria, revisioni decisionali, note e nuovi progetti.</p></div><Clock3 size={17} style={{ color: "var(--text-muted)" }}/></div>
          <div className="mt-4 grid items-end gap-1" style={{ height: 84, gridTemplateColumns: "repeat(13, minmax(0, 1fr))" }}>
            {data.timeline.map(item => <div key={item.week} className="flex h-full flex-col items-center justify-end gap-1" title={`${item.label}: ${item.count} attività`}><span className="w-full rounded-t-sm" style={{ height: `${item.count ? Math.max(5, (item.count / maxActivity) * 62) : 2}px`, background: item.count ? "var(--accent)" : "var(--surface-soft)" }}/><span className="text-[8px]" style={{ color: "var(--text-muted)" }}>{item.label.split(" ")[0]}</span></div>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px]" style={{ color: "var(--text-muted)" }}><span>{data.activity.events} eventi memoria</span><span>{data.activity.decisionReviews} revisioni</span><span>{data.activity.notes} note</span><span>{data.activity.projectsCreated} progetti creati</span></div>
        </div>
        {data.opportunityStatuses.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{data.opportunityStatuses.map(item => <span key={item.status} className="rounded-full border px-3 py-1.5 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{item.status}: <strong>{item.count}</strong></span>)}</div>}
      </>}
      {data && <p className="mt-4 text-[10px] leading-5" style={{ color: "var(--text-muted)" }}>{data.methodology}<span className="mt-1 block">Aggiornato: {new Date(data.generatedAt).toLocaleString("it-IT")}</span></p>}
    </div>
  </section>;
}
