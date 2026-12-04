"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Archive, CheckCircle2, Clock3, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

type Fact = {
  id: string;
  value: string;
  status: string;
  sourceType?: string;
  sourceId?: string | null;
  observedAt?: string;
  lastVerifiedAt?: string | null;
  ageDays?: number | null;
};
type Contradiction = {
  id: string;
  propertyKey: string;
  subjectKey: string;
  factA: Fact;
  factB: Fact;
};

function dateLabel(value?: string | null) {
  if (!value) return "Data non disponibile";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("it-IT", { dateStyle: "medium" }).format(date) : "Data non disponibile";
}

export function TemporalMemoryReview() {
  const [contradictions, setContradictions] = useState<Contradiction[]>([]);
  const [stale, setStale] = useState<Fact[]>([]);
  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [contradictionResponse, staleResponse] = await Promise.all([
        fetch("/api/memory/contradictions", { cache: "no-store" }),
        fetch("/api/memory/stale", { cache: "no-store" }),
      ]);
      if (!contradictionResponse.ok || !staleResponse.ok) throw new Error("La memoria temporale v2 non è ancora attiva sul database.");
      const [contradictionData, staleData] = await Promise.all([contradictionResponse.json(), staleResponse.json()]);
      setContradictions(contradictionData.contradictions || []);
      setStale(staleData.items || []);
      setAvailable(true);
    } catch (error) {
      setAvailable(false);
      if (error instanceof Error) console.info(error.message);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const confirm = async (factId: string, contradiction?: Contradiction, supersedesFactId?: string) => {
    if (busy) return;
    setBusy(factId);
    try {
      const response = await fetch(`/api/memory/${factId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contradiction ? { contradictionId: contradiction.id, supersedesFactId } : {}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Conferma non riuscita.");
      toast.success(contradiction ? "Contraddizione risolta con la tua conferma." : "Informazione riconfermata.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Operazione non riuscita.");
    } finally { setBusy(null); }
  };

  const archive = async (fact: Fact) => {
    if (busy) return;
    setBusy(fact.id);
    try {
      const response = await fetch("/api/memory/stale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factId: fact.id, reason: "Archiviato dall'utente durante la revisione delle informazioni obsolete." }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Archiviazione non riuscita.");
      toast.success("Informazione archiviata. Lo storico è stato conservato.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Archiviazione non riuscita.");
    } finally { setBusy(null); }
  };

  if (loading) return <div className="h-24 rounded-2xl animate-pulse" style={{ background: "var(--surface-soft)" }} />;
  if (!available) return (
    <section className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
      <div className="flex items-start gap-3">
        <ShieldCheck size={18} style={{ color: "var(--accent)" }}/>
        <div><h3 className="text-sm font-semibold">Memoria temporale avanzata</h3><p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>Le funzioni di contraddizione e obsolescenza sono predisposte. Diventeranno operative dopo l'applicazione controllata della migrazione PostgreSQL.</p></div>
      </div>
    </section>
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><div className="flex items-center gap-2"><h3 className="text-sm font-semibold">Integrità della memoria</h3><span className="rounded-full px-2 py-1 text-[10px] font-semibold" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{contradictions.length + stale.length} da rivedere</span></div><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Le informazioni non vengono eliminate né dichiarate false automaticamente.</p></div>
        <button onClick={() => { setLoading(true); void load(); }} className="rounded-lg border p-2" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }} aria-label="Aggiorna memoria"><RefreshCw size={14}/></button>
      </div>

      {contradictions.length > 0 && <div className="rounded-2xl border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="flex items-center gap-2"><AlertTriangle size={16} className="text-amber-500"/><h4 className="text-xs font-semibold">Contraddizioni da risolvere · {contradictions.length}</h4></div>
        {contradictions.map(item => (
          <article key={item.id} className="rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] font-semibold">{item.propertyKey}</span><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>Soggetto: {item.subjectKey}</span></div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[item.factA, item.factB].map((fact, index) => {
                const previous = index === 0 ? item.factB : item.factA;
                return <div key={fact.id} className="rounded-lg border p-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
                  <p className="text-xs font-medium leading-relaxed">{fact.value}</p>
                  <p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{fact.sourceType || "Fonte non specificata"} · osservato {dateLabel(fact.observedAt)}</p>
                  <button disabled={busy !== null} onClick={() => confirm(fact.id, item, previous.id)} className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
                    <CheckCircle2 size={13}/> Conferma questo fatto
                  </button>
                </div>;
              })}
            </div>
            <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>La scelta chiude il periodo di validità dell'altro fatto e conserva entrambi nello storico.</p>
          </article>
        ))}
      </div>}

      {stale.length > 0 && <div className="rounded-2xl border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="flex items-center gap-2"><Clock3 size={16} className="text-amber-500"/><h4 className="text-xs font-semibold">Informazioni da riconfermare · {stale.length}</h4></div>
        {stale.map(fact => <article key={fact.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
          <div className="min-w-0 flex-1"><p className="text-xs font-medium">{fact.value}</p><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Ultima verifica {dateLabel(fact.lastVerifiedAt)} · {fact.ageDays ?? "?"} giorni</p></div>
          <div className="flex gap-2"><button disabled={busy !== null} onClick={() => confirm(fact.id)} className="rounded-lg px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><RefreshCw size={12} className="inline mr-1"/>Riconferma</button><button disabled={busy !== null} onClick={() => archive(fact)} className="rounded-lg border px-3 py-2 text-[11px] font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><Archive size={12} className="inline mr-1"/>Archivia</button></div>
        </article>)}
      </div>}

      {!contradictions.length && !stale.length && <div className="rounded-2xl border p-4 text-xs" style={{ borderColor: "var(--border)", background: "var(--card)", color: "var(--text-muted)" }}>Nessuna contraddizione aperta o informazione obsoleta. Le informazioni non confermate restano separate dai fatti attivi.</div>}
    </section>
  );
}
