"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, BrainCircuit, Check, Clock3, RefreshCw, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";

type MemoryItem = {
  id: string;
  type: string;
  label: string;
  description: string | null;
  source: string | null;
  createdAt: string;
};

const typeLabels: Record<string, string> = {
  INTEREST: "Interesse", SKILL: "Competenza", KNOWLEDGE: "Conoscenza",
  PROBLEM: "Problema", PROJECT: "Progetto", OPPORTUNITY: "Opportunità",
  GOAL: "Obiettivo", CURIOSITY: "Curiosità",
};

export function MemoryReview() {
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/memory", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Memoria non disponibile.");
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento della memoria.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const decide = async (item: MemoryItem, decision: "confirm" | "reject") => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      const response = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: item.id, decision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Decisione non salvata.");
      setItems(current => current.filter(entry => entry.id !== item.id));
      setTotal(value => Math.max(0, value - 1));
      toast.success(decision === "confirm" ? "Informazione confermata." : "Informazione esclusa dalla memoria attiva.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante la revisione.");
    } finally { setBusyId(null); }
  };

  return (
    <section className="memory-review-card">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="memory-review-icon"><BrainCircuit size={19}/></div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">Memoria da verificare</h3>
              <span className="memory-review-count">{total}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Le informazioni dedotte dall'AI restano ipotesi finché non le confermi. La tua revisione migliora il contesto usato dal sistema.
            </p>
          </div>
        </div>
        <button onClick={() => { setLoading(true); void load(); }} aria-label="Aggiorna memoria" className="memory-review-refresh"><RefreshCw size={15}/></button>
      </div>

      {loading ? (
        <div className="mt-4 flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><Clock3 size={14}/> Caricamento delle informazioni da verificare…</div>
      ) : items.length ? (
        <div className="mt-4 space-y-3">
          {items.slice(0, 6).map(item => {
            const sourceLabel = item.source?.startsWith("chatgpt-archive:") ? "Archivio ChatGPT" : item.source?.startsWith("ai:") ? "Suggerimento AI" : "Origine non specificata";
            const evidence = item.description?.split("\n").find(line => line.toLowerCase().includes("evidenza user:"));
            return (
              <article key={item.id} className="memory-review-item">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="memory-review-type">{typeLabels[item.type] || item.type}</span>
                  <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{sourceLabel}</span>
                </div>
                <p className="mt-2 text-sm font-medium leading-relaxed">{item.label}</p>
                {evidence && <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{evidence}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button disabled={busyId === item.id} onClick={() => decide(item, "confirm")} className="memory-review-confirm"><Check size={13}/> Conferma</button>
                  <button disabled={busyId === item.id} onClick={() => decide(item, "reject")} className="memory-review-reject"><X size={13}/> Non è corretto</button>
                </div>
              </article>
            );
          })}
          {total > items.length && <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Mostrate le prime {items.length} informazioni. Le altre restano in attesa di revisione.</p>}
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>
          <BadgeCheck size={15} className="text-emerald-500"/> Nessuna ipotesi in attesa. La memoria attiva non contiene suggerimenti da confermare.
        </div>
      )}
      <div className="mt-4 flex items-center gap-2 text-[10px]" style={{ color: "var(--text-muted)" }}><ShieldAlert size={13}/> Confermare rende l'informazione esplicita; rifiutarla la esclude dalle ipotesi attive. Le fonti originali non vengono cancellate.</div>
    </section>
  );
}
