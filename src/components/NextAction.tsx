"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, Compass, Lightbulb, RefreshCw, Target, Zap, BrainCircuit, Sparkles, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

type Recommendation = {
  kind: "task" | "opportunity" | "project" | "skill" | "empty";
  id?: string;
  title: string;
  detail?: string;
  reason: string;
  destination: string;
  actionLabel: string;
  intelligence?: "ai_contextual" | "priority_fallback";
};

export function NextAction({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [item, setItem] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/next-action", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Suggerimento non disponibile.");
      setItem(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const completeTask = async () => {
    if (!item?.id || item.kind !== "task" || completing) return;
    setCompleting(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, completed: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Attività non completata.");
      toast.success("Attività completata. Ottimo lavoro!");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile completare l'attività.");
    } finally { setCompleting(false); }
  };

  const Icon = item?.kind === "opportunity" ? Lightbulb : item?.kind === "project" ? Target : item?.kind === "skill" ? Compass : Zap;

  return (
    <section className="next-action-shell relative isolate overflow-hidden rounded-[28px] border p-5 md:p-8" aria-labelledby="next-action-title">
      <div className="next-action-orb next-action-orb-one" />
      <div className="next-action-orb next-action-orb-two" />
      <div className="absolute inset-0 pointer-events-none opacity-[.055]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)", backgroundSize: "34px 34px", maskImage: "linear-gradient(90deg, black, transparent 85%)" }} />
      <div className="relative z-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 mb-5">
            <span className="next-action-mark"><BrainCircuit size={17}/></span>
            <span className="text-[10px] uppercase tracking-[.24em] font-bold text-indigo-200">Personal intelligence system</span>
            <span className="next-action-live"><span/> {item?.intelligence === "ai_contextual" ? "AI attiva" : "Analisi contestuale"}</span>
          </div>
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wide text-white/55 mb-2">IL TUO PROSSIMO PASSO, SCELTO CON CRITERIO</p>
            {loading && !item ? (
              <div className="space-y-3"><div className="h-8 w-3/4 max-w-lg rounded-lg bg-white/10 animate-pulse"/><div className="h-4 w-full max-w-xl rounded bg-white/10 animate-pulse"/></div>
            ) : item ? (
              <>
                <div className="flex items-start gap-3">
                  <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-indigo-100"><Icon size={20}/></div>
                  <div className="min-w-0">
                    <h2 id="next-action-title" className="text-2xl md:text-[32px] leading-[1.12] font-semibold tracking-[-.035em] text-white">{item.title}</h2>
                    {item.detail && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/60 line-clamp-2">{item.detail}</p>}
                  </div>
                </div>
                <div className="mt-5 flex max-w-3xl gap-3 rounded-2xl border border-white/10 bg-black/15 p-3.5 md:p-4">
                  <Sparkles size={16} className="mt-0.5 shrink-0 text-cyan-200"/>
                  <p className="text-sm leading-relaxed text-white/85">{item.reason}</p>
                </div>
              </>
            ) : <p className="text-sm text-white/65">Nessun suggerimento disponibile al momento.</p>}
          </div>
        </div>
        <div className="relative flex flex-wrap items-center gap-2 lg:justify-end">
          {item?.kind === "task" && <button onClick={completeTask} disabled={completing || loading} className="next-action-primary"><Check size={16}/>{completing ? "Salvataggio…" : "Segna completata"}</button>}
          {item && <button onClick={() => onNavigate(item.destination)} disabled={loading} className="next-action-secondary">{item.actionLabel}<ArrowRight size={16}/></button>}
          <button onClick={refresh} disabled={loading} aria-label="Ricalcola prossima azione" title="Ricalcola" className="next-action-refresh"><RefreshCw size={15} className={loading ? "animate-spin" : ""}/></button>
        </div>
      </div>
      <div className="relative z-10 mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-[10px] font-medium uppercase tracking-[.16em] text-white/40">
        <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13}/> Basato sui tuoi dati</span>
        <span className="inline-flex items-center gap-1.5"><Sparkles size={13}/> Impatto · fattibilità · coerenza</span>
        <span className="ml-auto hidden sm:inline">One next move at a time</span>
      </div>
    </section>
  );
}
