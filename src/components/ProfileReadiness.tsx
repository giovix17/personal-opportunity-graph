"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, CheckCircle2, CircleDashed, ShieldCheck, Sparkles } from "lucide-react";

type Readiness = {
  score: number;
  level: string;
  dimensions: Array<{ id: string; label: string; detail: string; value: number; weight: number }>;
  counts: { trustedSignals: number; categories: number; confirmedConnections: number; linkedOpportunities: number; activeProjects: number; tasks: number; completedTasks: number; skills: number; notes: number };
  nextStep: { label: string; detail: string } | null;
};

export function ProfileReadiness() {
  const [data, setData] = useState<Readiness | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/profile/readiness", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Readiness unavailable");
        return response.json();
      })
      .then(value => { if (!cancelled) setData(value); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  if (failed) return null;
  if (!data) return <div className="h-36 rounded-2xl animate-pulse" style={{ background: "var(--surface-soft)" }} />;

  return (
    <section className="my-7 rounded-[26px] border p-5 md:p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="profile-readiness-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Activity size={19}/></span>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h3 id="profile-readiness-title" className="text-sm font-semibold">Maturità del tuo ecosistema</h3><span className="rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wider" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Indice strutturale</span></div>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Misura quanto il tuo spazio è organizzato per trasformare segnali personali in azioni concrete.</p>
          </div>
        </div>
        <div className="flex items-baseline gap-1"><strong className="text-3xl tracking-tight tabular-nums">{data.score}</strong><span className="text-xs" style={{ color: "var(--text-muted)" }}>/100</span></div>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full transition-all" style={{ width: data.score + "%", background: "linear-gradient(90deg, var(--accent), #22d3ee)" }}/></div>
      <div className="mt-2 flex items-center justify-between text-[10px]" style={{ color: "var(--text-muted)" }}><span>{data.level}</span><span>Calcolato sui dati confermati, senza chiamate AI</span></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {data.dimensions.map(item => <div key={item.id} className="rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
          <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-semibold">{item.label}</span>{item.value >= 80 ? <CheckCircle2 size={13} className="shrink-0 text-emerald-500"/> : <CircleDashed size={13} className="shrink-0" style={{ color: "var(--text-muted)" }}/>}</div>
          <div className="mt-2 text-lg font-semibold tabular-nums">{item.value}%</div>
          <div className="mt-2 h-1 overflow-hidden rounded-full" style={{ background: "var(--border)" }}><div className="h-full rounded-full" style={{ width: item.value + "%", background: "var(--accent)" }}/></div>
          <p className="mt-2 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.detail}</p>
        </div>)}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-start gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-500"/><p className="text-xs leading-relaxed"><strong>Prossimo miglioramento:</strong> {data.nextStep ? data.nextStep.detail : "Le cinque aree principali sono ben sviluppate. Continua a mantenere aggiornati i tuoi dati."}</p></div>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold" style={{ color: "var(--text-muted)" }}><Sparkles size={12}/> {data.counts.trustedSignals} segnali affidabili · {data.counts.confirmedConnections} connessioni confermate <ArrowUpRight size={12}/></span>
      </div>
    </section>
  );
}
