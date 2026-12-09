"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, Compass, RefreshCw, Sparkles, Target } from "lucide-react";
import { adaptiveFocusMethodology, buildAdaptiveFocusPlan, type AdaptiveFocusCandidate } from "@/lib/adaptive-focus";

type FocusResponse = {
  recommendations: AdaptiveFocusCandidate[];
  counts: { dueDecisionReviews: number; longOpenTasks: number; projectsWithoutTasks: number; totalSuggestions: number };
  coverage?: { truncated?: { projects?: boolean; tasks?: boolean; decisions?: boolean } };
  methodology?: string;
};

const labels = { DECISION: "DECISIONE DA RIVEDERE", TASK: "ATTIVITÀ DA SBLOCCARE", PROJECT: "PRIMO PASSO DI PROGETTO" };
const durations = { DECISION: 25, TASK: 40, PROJECT: 30 };

export function AdaptiveFocusPlanner({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [data, setData] = useState<FocusResponse | null>(null);
  const [capacity, setCapacity] = useState(90);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/intelligence/execution-focus", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Il focus operativo non è disponibile.");
      setData(body as FocusResponse);
      setCompletedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Il focus operativo non è disponibile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const result = useMemo(
    () => buildAdaptiveFocusPlan(data?.recommendations || [], capacity, completedIds),
    [data, capacity, completedIds],
  );

  const toggleCompleted = (id: string) => {
    setCompletedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  };

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="adaptive-focus-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Target size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>ADAPTIVE FOCUS ENGINE</div><h3 id="adaptive-focus-title" className="mt-1 text-lg font-semibold">Il piano per la tua prossima sessione</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Una lista breve, costruita sui segnali operativi già presenti nel tuo workspace.</p></div>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>{loading ? "Aggiornamento…" : "Ricalcola"}</button>
      </div>

      <div className="mt-5 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-xs font-semibold">Quanto tempo vuoi dedicare?</div><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Imposta la capacità della sessione: il piano si adatta automaticamente.</p></div><strong className="text-2xl tabular-nums">{capacity}<span className="ml-1 text-xs font-normal" style={{ color: "var(--text-muted)" }}>min</span></strong></div>
        <input aria-label="Minuti disponibili" type="range" min={30} max={240} step={15} value={capacity} onChange={event => setCapacity(Number(event.target.value))} className="mt-3 w-full accent-[var(--accent)]"/>
        <div className="mt-1 flex justify-between text-[10px]" style={{ color: "var(--text-muted)" }}><span>30 min</span><span>4 ore</span></div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{error}</p>}
      {loading && !data && <div className="mt-5 h-44 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><Clock3 size={14} style={{ color: "var(--accent)" }}/><div className="mt-2 text-lg font-semibold tabular-nums">{result.allocatedMinutes}m</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Pianificati</div></div>
          <div className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><Sparkles size={14} style={{ color: "var(--accent)" }}/><div className="mt-2 text-lg font-semibold tabular-nums">{result.remainingMinutes}m</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Margine libero</div></div>
          <div className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><CheckCircle2 size={14} style={{ color: "var(--accent)" }}/><div className="mt-2 text-lg font-semibold tabular-nums">{result.completedCount}/{result.totalCandidates}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Completati qui</div></div>
        </div>

        {result.plan.length ? <div className="mt-4 space-y-2">{result.plan.map((item, index) => {
          const done = completedIds.includes(item.id);
          return <article key={item.kind + item.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", opacity: done ? 0.62 : 1 }}>
            <div className="flex items-start gap-3">
              <button type="button" onClick={() => toggleCompleted(item.id)} aria-label={done ? "Segna come da fare" : "Segna come completato"} aria-pressed={done} className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border" style={{ borderColor: done ? "var(--accent)" : "var(--border)", background: done ? "var(--accent)" : "transparent", color: done ? "white" : "var(--text-muted)" }}>{done ? <CheckCircle2 size={15}/> : <span className="text-[10px] font-semibold">{index + 1}</span>}</button>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[9px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}>{labels[item.kind]}</span><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>· {item.minutes} min</span></div><h4 className={done ? "mt-1 text-sm font-semibold line-through" : "mt-1 text-sm font-semibold"}>{item.title}</h4><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{item.detail}</p><p className="mt-2 text-xs leading-5">{item.reason}</p><button type="button" onClick={() => onNavigate(item.destination === "mission" ? "work" : "work")} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri e lavora <ArrowRight size={13}/></button></div>
            </div>
          </article>;
        })}</div> : <div className="mt-4 rounded-2xl p-5 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><CheckCircle2 size={18} className="mb-2" style={{ color: "var(--accent)" }}/>Nessuna raccomandazione entra nel tempo selezionato. Prova ad aumentare la sessione oppure aggiorna il focus operativo.</div>}

        {result.deferredCount > 0 && <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}>{result.deferredCount} elementi restano fuori da questa sessione: non sono stati eliminati né modificati.</p>}
        {data.coverage?.truncated && Object.values(data.coverage.truncated).some(Boolean) && <p className="mt-3 text-[10px]" style={{ color: "var(--text-muted)" }}>Attenzione: alcune raccolte superano il limite di analisi; il piano potrebbe essere parziale.</p>}
        <p className="mt-4 border-t pt-3 text-[10px] leading-5" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{adaptiveFocusMethodology}<span className="mt-1 block">Le spunte sono locali alla sessione e si azzerano quando ricalcoli il piano.</span></p>
      </>}
    </div>
  </section>;
}
