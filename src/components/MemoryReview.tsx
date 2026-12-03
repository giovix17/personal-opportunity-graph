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
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/memory?offset=0", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Memoria non disponibile.");
      setItems(data.items || []);
      setTotal(data.total || 0);
      setHasMore(Boolean(data.hasMore));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento della memoria.");
    } finally { setLoading(false); }
  }, []);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/memory?offset=${items.length}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Altre informazioni non disponibili.");
      setItems(current => [...current, ...(data.items || [])]);
      setHasMore(Boolean(data.hasMore));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento della memoria.");
    } finally { setLoadingMore(false); }
  };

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
              Qui dovrebbero comparire solo ipotesi sul tuo profilo personale: interessi, capacità, obiettivi e progetti. Appunti, lezioni e nozioni universitarie non sono tratti personali e vengono esclusi.
            </p>
          </div>
        </div>
        <button onClick={() => { setLoading(true); void load(); }} aria-label="Aggiorna memoria" className="memory-review-refresh"><RefreshCw size={15}/></button>
      </div>

      {loading ? (
        <div className="mt-4 flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><Clock3 size={14}/> Caricamento delle informazioni da verificare…</div>
      ) : items.length ? (
        <div className="mt-4 space-y-3">
          {items.map(item => {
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
                  <button disabled={busyId === item.id} onClick={() => decide(item, "confirm")} className="memory-review-confirm"><Check size={13}/> Conferma come informazione personale</button>
                  <button disabled={busyId === item.id} onClick={() => decide(item, "reject")} className="memory-review-reject"><X size={13}/> Escludi dal profilo</button>
                </div>
              </article>
            );
          })}
          {hasMore && <button onClick={loadMore} disabled={loadingMore} className="w-full rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{loadingMore ? "Caricamento…" : `Mostra altre informazioni · ${Math.max(0, total - items.length)} rimanenti`}</button>}
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>
          <BadgeCheck size={15} className="text-emerald-500"/> Nessuna ipotesi personale da verificare. I contenuti didattici dell’archivio non vengono trattati come caratteristiche, passioni o competenze.
        </div>
      )}
      <div className="mt-4 flex items-center gap-2 text-[10px]" style={{ color: "var(--text-muted)" }}><ShieldAlert size={13}/> Confermare rende l'informazione esplicita; rifiutarla la esclude dalle ipotesi attive. Le fonti originali non vengono cancellate.</div>
    </section>
  );
}
