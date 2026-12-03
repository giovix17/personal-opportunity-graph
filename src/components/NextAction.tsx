"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, Compass, Lightbulb, RefreshCw, Target, Zap } from "lucide-react";
import { toast } from "sonner";

type Recommendation = {
  kind: "task" | "opportunity" | "project" | "skill" | "empty";
  id?: string;
  title: string;
  detail?: string;
  reason: string;
  destination: string;
  actionLabel: string;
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
    <section className="relative overflow-hidden rounded-2xl border p-5 md:p-7" style={{ background: "linear-gradient(125deg, color-mix(in srgb, var(--accent) 13%, var(--card)), var(--card) 72%)", borderColor: "color-mix(in srgb, var(--accent) 28%, var(--border))", boxShadow: "var(--shadow-soft)" }}>
      <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full blur-3xl opacity-20" style={{ background: "var(--accent)" }} />
      <div className="relative flex flex-col md:flex-row md:items-center gap-5">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[.2em] font-bold mb-3" style={{ color: "var(--accent)" }}>
            <Zap size={14}/> La prossima mossa
            <span className="rounded-full px-2 py-1 normal-case tracking-normal font-medium" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Suggerimento basato sui tuoi dati</span>
          </div>
          {loading && !item ? <div className="space-y-2"><div className="h-5 w-2/3 rounded animate-pulse" style={{ background: "var(--surface-soft)" }}/><div className="h-3 w-full rounded animate-pulse" style={{ background: "var(--surface-soft)" }}/></div> : item ? <>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 p-2 rounded-xl shrink-0" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Icon size={20}/></div>
              <div className="min-w-0">
                <h2 className="text-xl md:text-2xl font-bold tracking-tight leading-tight">{item.title}</h2>
                {item.detail && <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.detail}</p>}
                <p className="text-sm mt-3 leading-relaxed">{item.reason}</p>
              </div>
            </div>
          </> : <p className="text-sm" style={{ color: "var(--text-muted)" }}>Nessun suggerimento disponibile al momento.</p>}
        </div>
        {item && <div className="relative flex md:flex-col gap-2 shrink-0">
          {item.kind === "task" && <button onClick={completeTask} disabled={completing || loading} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><Check size={16}/>{completing ? "Salvataggio…" : "Segna completata"}</button>}
          <button onClick={() => onNavigate(item.destination)} disabled={loading} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold" style={{ borderColor: "var(--border)", background: "var(--card)" }}>{item.actionLabel}<ArrowRight size={16}/></button>
          <button onClick={refresh} disabled={loading} aria-label="Aggiorna suggerimento" className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs" style={{ color: "var(--text-muted)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/> Aggiorna</button>
        </div>}
      </div>
    </section>
  );
}
