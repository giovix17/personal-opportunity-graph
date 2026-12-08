"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, Archive, BadgeCheck, BookOpenCheck, Clock3, Fingerprint, RefreshCw, ShieldCheck } from "lucide-react";

type IntegrityReport = {
  metrics: {
    totalFacts: number; confirmedFacts: number; proposedFacts: number; archivedFacts: number;
    needsVerification: number; missingEvidence: number; openContradictions: number;
    recentEventsCount: number; evidenceCoverage: number; graphHypotheses: number; graphConfirmed: number;
  };
  contradictions: Array<{
    id: string; subjectKey: string; propertyKey: string; contextKey: string | null; createdAt: string;
    factA: { id: string; value: string; sourceTitle: string | null; confidence: number; sourceType: string };
    factB: { id: string; value: string; sourceTitle: string | null; confidence: number; sourceType: string };
  }>;
  events: Array<{
    id: string; eventType: string; actor: string; occurredAt: string;
    fact: { id: string; value: string; sourceTitle: string | null };
  }>;
  generatedAt: string;
  methodology: string;
};

const dateFormatter = new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short" });

export function MemoryIntegrityPanel() {
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/intelligence/memory-integrity", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Report non disponibile.");
      setReport(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Report non disponibile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const metrics = report?.metrics;
  const cards = metrics ? [
    { label: "Fatti confermati", value: metrics.confirmedFacts, icon: BadgeCheck, detail: "Memorie canoniche attive" },
    { label: "Da verificare", value: metrics.needsVerification, icon: Clock3, detail: "Non riconfermate da 180 giorni" },
    { label: "Senza evidenza", value: metrics.missingEvidence, icon: Fingerprint, detail: "Fonte o estratto mancante" },
    { label: "Contraddizioni", value: metrics.openContradictions, icon: AlertTriangle, detail: "Richiedono una decisione" },
  ] : [];

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="memory-integrity-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><ShieldCheck size={19}/></span>
          <div>
            <div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>MEMORY INTELLIGENCE · QUALITY CONTROL</div>
            <h3 id="memory-integrity-title" className="mt-1 text-lg font-semibold">Integrità della memoria</h3>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Controlla affidabilità, provenienza e attualità delle informazioni personali.</p>
          </div>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>{loading ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>

      {error && <p role="alert" className="mt-4 text-sm" style={{ color: "var(--danger,#dc6868)" }}>{error}</p>}
      {loading && !report && <div className="mt-5 h-28 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {report && metrics && <>
        <div className="mt-5 grid grid-cols-2 gap-2 xl:grid-cols-4">
          {cards.map(card => <div key={card.label} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}>
            <card.icon size={15} style={{ color: "var(--accent)" }}/>
            <div className="mt-2 text-2xl font-semibold tabular-nums">{card.value}</div>
            <div className="mt-1 text-xs font-medium">{card.label}</div>
            <div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{card.detail}</div>
          </div>)}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between gap-2 text-xs"><span className="font-medium">Copertura delle evidenze</span><strong className="tabular-nums">{metrics.evidenceCoverage}%</strong></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: metrics.evidenceCoverage + "%", background: "var(--accent)" }}/></div>
            <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{metrics.totalFacts} fatti registrati · {metrics.proposedFacts} proposte · {metrics.archivedFacts} archiviati</p>
          </div>
          <div className="rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-medium"><Activity size={14} style={{ color: "var(--accent)" }}/> Grafo personale</div>
            <div className="mt-2 text-sm font-semibold tabular-nums">{metrics.graphConfirmed} confermati <span className="font-normal" style={{ color: "var(--text-muted)" }}>· {metrics.graphHypotheses} ipotesi</span></div>
            <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>I nodi del grafo e i fatti temporali sono conteggiati separatamente.</p>
          </div>
          <div className="rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-medium"><BookOpenCheck size={14} style={{ color: "var(--accent)" }}/> Tracciabilità</div>
            <div className="mt-2 text-sm font-semibold tabular-nums">{metrics.recentEventsCount} eventi</div>
            <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>Modifiche e verifiche registrate negli ultimi 30 giorni.</p>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Contraddizioni aperte</h4><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>Ultime 5</span></div>
            {report.contradictions.length ? <div className="space-y-2">{report.contradictions.map(item => <article key={item.id} className="rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}>
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>{item.subjectKey} · {item.propertyKey}</div>
              <div className="grid gap-2 sm:grid-cols-2"><div className="rounded-xl p-2 text-xs" style={{ background: "var(--surface-soft)" }}><span className="mb-1 block text-[9px]" style={{ color: "var(--text-muted)" }}>EVIDENZA A</span>{item.factA.value}</div><div className="rounded-xl p-2 text-xs" style={{ background: "var(--surface-soft)" }}><span className="mb-1 block text-[9px]" style={{ color: "var(--text-muted)" }}>EVIDENZA B</span>{item.factB.value}</div></div>
              <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>Non viene scelta automaticamente una versione: serve una verifica esplicita.</p>
            </article>)}</div> : <div className="rounded-2xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><ShieldCheck size={15} className="mb-2 inline"/> Nessuna contraddizione aperta registrata.</div>}
          </div>
          <div>
            <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Registro delle verifiche</h4><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>Ultimi 6 eventi</span></div>
            {report.events.length ? <ol className="space-y-3">{report.events.map(item => <li key={item.id} className="flex gap-3 text-xs"><span className="mt-0.5 h-2 w-2 shrink-0 rounded-full" style={{ background: "var(--accent)" }}/><div className="min-w-0"><p className="font-medium">{item.eventType.replaceAll("_", " ") } · {item.fact.value}</p><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{item.actor} · {dateFormatter.format(new Date(item.occurredAt))}</p></div></li>)}</ol> : <div className="rounded-2xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><Archive size={15} className="mb-2 inline"/> Il registro si popolerà quando inizierai a confermare o aggiornare le informazioni personali.</div>}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
          <span>Sola lettura · nessuna inferenza automatica · nessuna cancellazione</span>
          <span>Aggiornato {dateFormatter.format(new Date(report.generatedAt))}</span>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{report.methodology}</p>
      </>}
    </div>
  </section>;
}
