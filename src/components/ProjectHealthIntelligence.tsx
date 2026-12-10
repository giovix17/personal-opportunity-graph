"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, CircleDashed, Clock3, FolderKanban, RefreshCw, Rocket, ShieldCheck } from "lucide-react";

type HealthItem = {
  id: string; name: string; description: string; status: string;
  label: "COMPLETATO" | "PRONTO_PER_CHIUSURA" | "DA_AVVIARE" | "IN_STALLO" | "DA_MONITORARE" | "IN_CORSO";
  attentionScore: number; tasks: { open: number; completed: number; total: number };
  progress: number; daysSinceUpdate: number; ageDays: number; signals: string[]; nextAction: string;
};
type HealthData = {
  items: HealthItem[];
  summary: { total: number; active: number; atRisk: number; needsStart: number; readyToClose: number; completed: number };
  methodology: string; generatedAt: string; coverage: { projectsAnalyzed: number; projectLimit: number; mayBeTruncated: boolean };
};
const labelText: Record<HealthItem["label"], string> = {
  COMPLETATO: "Completato", PRONTO_PER_CHIUSURA: "Pronto per chiusura", DA_AVVIARE: "Da avviare",
  IN_STALLO: "In stallo", DA_MONITORARE: "Da monitorare", IN_CORSO: "In corso",
};
const labelTone: Record<HealthItem["label"], string> = {
  COMPLETATO: "var(--text-muted)", PRONTO_PER_CHIUSURA: "var(--success, var(--accent))", DA_AVVIARE: "var(--accent)",
  IN_STALLO: "var(--danger, var(--accent))", DA_MONITORARE: "var(--warning, var(--accent))", IN_CORSO: "var(--accent)",
};

export function ProjectHealthIntelligence({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/intelligence/project-health", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Analisi non disponibile.");
      setData(body as HealthData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analisi non disponibile.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="project-health-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><FolderKanban size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>PORTFOLIO INTELLIGENCE</div><h3 id="project-health-title" className="mt-1 text-lg font-semibold">Salute e slancio dei progetti</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Capisci cosa portare avanti, riattivare o chiudere.</p></div>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>{loading ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{error}</p>}
      {loading && !data && <div className="mt-5 h-44 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-5">
          {[
            { label: "Attivi", value: data.summary.active, icon: Activity },
            { label: "Da riattivare", value: data.summary.atRisk, icon: AlertTriangle },
            { label: "Da avviare", value: data.summary.needsStart, icon: Rocket },
            { label: "Da chiudere", value: data.summary.readyToClose, icon: CheckCircle2 },
            { label: "Completati", value: data.summary.completed, icon: ShieldCheck },
          ].map(metric => { const Icon = metric.icon; return <div key={metric.label} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><Icon size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums">{metric.value}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{metric.label}</div></div>; })}
        </div>
        {!data.items.length ? <div className="mt-4 rounded-2xl p-5 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non hai ancora progetti da analizzare. Quando ne creerai uno, qui troverai priorità operative e prossimi passi.</div> :
          <div className="mt-4 space-y-3">{data.items.slice(0, 6).map(item => <article key={item.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-semibold">{item.name}</h4><span className="rounded-full px-2 py-1 text-[10px] font-medium" style={{ background: "var(--surface-soft)", color: labelTone[item.label] }}>{labelText[item.label]}</span></div><p className="mt-1 line-clamp-2 text-xs" style={{ color: "var(--text-muted)" }}>{item.description}</p></div>
              <div className="text-right"><div className="text-lg font-semibold tabular-nums">{item.attentionScore}<span className="ml-1 text-[10px] font-normal" style={{ color: "var(--text-muted)" }}>/100</span></div><div className="text-[9px] uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>attenzione</div></div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 text-[10px]" style={{ color: "var(--text-muted)" }}><span>{item.tasks.completed}/{item.tasks.total} attività completate</span><span>{item.daysSinceUpdate === 0 ? "Aggiornato oggi" : `Aggiornato ${item.daysSinceUpdate} gg fa`}</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: item.progress + "%", background: "var(--accent)" }}/></div>
            <div className="mt-3 flex flex-wrap gap-2">{item.signals.slice(0, 3).map(signal => <span key={signal} className="rounded-lg px-2 py-1 text-[10px]" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{signal}</span>)}</div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--border)" }}><p className="max-w-2xl text-xs leading-5">{item.nextAction}</p><button type="button" onClick={() => onNavigate("work")} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri progetto <CircleDashed size={13}/></button></div>
          </article>)}</div>}
        {data.coverage.mayBeTruncated && <p className="mt-3 text-[10px]" style={{ color: "var(--text-muted)" }}>Analizzati i primi {data.coverage.projectLimit} progetti; la vista potrebbe essere parziale.</p>}
        <p className="mt-4 text-[10px] leading-5" style={{ color: "var(--text-muted)" }}>{data.methodology}<span className="mt-1 block">Aggiornato: {new Date(data.generatedAt).toLocaleString("it-IT")}</span></p>
      </>}
    </div>
  </section>;
}
