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
  sourceTitle?: string | null;
  createdAt: string;
  evidence?: string;
  sourceMessageIndex?: number | null;
  isArchiveDerived?: boolean;
  qualityScore?: number;
  qualityBand?: "strong" | "moderate" | "weak" | "review";
  qualityReasons?: string[];
  confidence: string;
  freshness?: "current" | "aging" | "stale";
  ageDays?: number;
  reviewCount?: number;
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
  const [hiddenLowQuality, setHiddenLowQuality] = useState(0);
  const [includeLowQuality, setIncludeLowQuality] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/memory?offset=0&includeLowQuality=${includeLowQuality}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Memoria non disponibile.");
      setItems(data.items || []);
      setTotal(data.total || 0);
      setHasMore(Boolean(data.hasMore));
      setHiddenLowQuality(Number(data.hiddenLowQuality || 0));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento della memoria.");
    } finally { setLoading(false); }
  }, [includeLowQuality]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/memory?offset=${items.length}&includeLowQuality=${includeLowQuality}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Altre informazioni non disponibili.");
      setItems(current => [...current, ...(data.items || [])]);
      setHasMore(Boolean(data.hasMore));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento della memoria.");
    } finally { setLoadingMore(false); }
  };

  useEffect(() => { void load(); }, [load]);

  const decide = async (item: MemoryItem, decision: "confirm" | "reject" | "reconfirm") => {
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
      if (decision === "reconfirm") {
        toast.success("Attualità dell'informazione riconfermata.");
        await load();
      } else {
        setItems(current => current.filter(entry => entry.id !== item.id));
        setTotal(value => Math.max(0, value - 1));
        toast.success(decision === "confirm" ? "Informazione confermata." : "Informazione esclusa dalla memoria attiva.");
      }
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

      {hiddenLowQuality > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3" style={{ background: "var(--surface-soft)" }}>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>{hiddenLowQuality} elementi importati sono stati nascosti perché troppo generici o poco supportati.</p>
        <button onClick={() => { setItems([]); setLoading(true); setIncludeLowQuality(value => !value); }} className="text-xs font-semibold" style={{ color: "var(--accent)" }}>{includeLowQuality ? "Nascondi elementi deboli" : "Mostra anche gli elementi deboli"}</button>
      </div>}

      {loading ? (
        <div className="mt-4 flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><Clock3 size={14}/> Caricamento delle informazioni da verificare…</div>
      ) : items.length ? (
        <div className="mt-4 space-y-3">
          {items.map(item => {
            const sourceLabel = item.source?.startsWith("chatgpt-archive:") ? "Archivio ChatGPT" : item.source?.startsWith("ai:") ? "Suggerimento AI" : "Origine non specificata";
            const evidence = item.evidence ? `Evidenza USER: ${item.evidence}` : item.description?.split("\n").find(line => line.toLowerCase().includes("evidenza user:"));
            return (
              <article key={item.id} className="memory-review-item">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="memory-review-type">{typeLabels[item.type] || item.type}</span>
                  <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{sourceLabel}</span>
                  {item.sourceTitle && <span className="max-w-full truncate text-[10px]" style={{ color: "var(--text-muted)" }}>· Fonte: {item.sourceTitle}</span>}
                  {item.sourceMessageIndex !== null && item.sourceMessageIndex !== undefined && <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{`Messaggio USER #${item.sourceMessageIndex + 1}`}</span>}
                  {item.isArchiveDerived && <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: item.qualityBand === "strong" ? "rgba(16,185,129,.12)" : item.qualityBand === "moderate" ? "rgba(245,158,11,.12)" : "rgba(239,68,68,.12)", color: item.qualityBand === "strong" ? "#10b981" : item.qualityBand === "moderate" ? "#d97706" : "#ef4444" }}>Qualità {item.qualityScore}/100</span>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium leading-relaxed">{item.label}</p>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: item.freshness === "stale" ? "rgba(239,68,68,.10)" : item.freshness === "aging" ? "rgba(245,158,11,.10)" : "var(--surface-soft)", color: item.freshness === "stale" ? "#ef4444" : item.freshness === "aging" ? "#d97706" : "var(--text-muted)" }}>
                    {item.freshness === "stale" ? "Da riconfermare" : item.freshness === "aging" ? "Da aggiornare" : "Recente"} · {item.ageDays || 0} gg
                  </span>
                </div>
                {evidence && <p className="mt-2 rounded-lg px-3 py-2 text-xs leading-relaxed" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{evidence}</p>}
                {item.isArchiveDerived && (!item.sourceTitle || item.sourceMessageIndex === null || item.sourceMessageIndex === undefined) && <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>Provenienza incompleta: titolo della fonte o indice del messaggio non disponibile. La conferma richiederà il recupero della fonte originale.</p>}
                {item.qualityReasons && item.qualityReasons.length > 0 && <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>Da valutare: {item.qualityReasons.join("; ")}.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.confidence === "DECLARED" ? (
                    <button disabled={busyId === item.id} onClick={() => decide(item, "reconfirm")} className="memory-review-confirm"><RefreshCw size={13}/> Riconferma attualità dell'informazione</button>
                  ) : (
                    <>
                      <button disabled={busyId === item.id} onClick={() => decide(item, "confirm")} className="memory-review-confirm"><Check size={13}/> Conferma come informazione personale</button>
                      <button disabled={busyId === item.id} onClick={() => decide(item, "reject")} className="memory-review-reject"><X size={13}/> Escludi dal profilo</button>
                    </>
                  )}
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
