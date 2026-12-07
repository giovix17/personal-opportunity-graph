"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowRight, CalendarClock, CheckCircle2, FileText, FolderKanban, RefreshCw, Sparkles } from "lucide-react";

type Briefing = {
  greeting: string;
  metrics: { activeProjects: number; openTasks: number; dueDecisionReviews: number; recentNotes: number };
  recommendations: Array<{ id: string; kind: "DECISION" | "TASK" | "PROJECT"; title: string; description: string; action: string }>;
  totalRecommendations: number;
  methodology: string;
  generatedAt: string;
  coverage: { truncated: { projects: boolean; tasks: boolean; decisions: boolean } };
};

const kindLabel = { DECISION: "DECISIONE", TASK: "ATTIVITÀ", PROJECT: "PROGETTO" };

export function DailyIntelligenceBriefing({ onNavigate }: { onNavigate: (destination: "decisions" | "projects") => void }) {
  const [data, setData] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/intelligence/daily-briefing", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Briefing non disponibile.");
      setData(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Briefing non disponibile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Sparkles size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>PERSONAL INTELLIGENCE · DAILY BRIEFING</div><h3 className="mt-1 text-lg font-semibold">Il tuo quadro operativo</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Una sintesi aggiornata dei dati che hai già registrato.</p></div>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>{loading ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm" style={{ color: "var(--danger,#dc6868)" }}>{error}</p>}
      {loading && !data && <div className="mt-5 h-24 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <p className="mt-5 text-sm" style={{ color: "var(--text-muted)" }}>{data.greeting}</p>
        <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
          {[{ label: "Progetti attivi", value: data.metrics.activeProjects, icon: FolderKanban }, { label: "Attività aperte", value: data.metrics.openTasks, icon: Activity }, { label: "Decisioni da rivedere", value: data.metrics.dueDecisionReviews, icon: CalendarClock }, { label: "Note negli ultimi 7 gg", value: data.metrics.recentNotes, icon: FileText }].map(metric => <div key={metric.label} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><metric.icon size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums">{metric.value}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{metric.label}</div></div>)}
        </div>
        <div className="mt-5">
          <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Cosa merita attenzione</h4><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{data.totalRecommendations} elementi rilevati</span></div>
          {data.recommendations.length ? <div className="space-y-2">{data.recommendations.map((item, index) => <article key={item.kind + item.id} className="flex flex-col gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--border)" }}><div className="min-w-0"><div className="mb-1 text-[9px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}>{String(index + 1).padStart(2, "0")} · {kindLabel[item.kind]}</div><h5 className="text-sm font-semibold">{item.title}</h5><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{item.description}</p><p className="mt-1 text-xs">{item.action}</p></div><button type="button" onClick={() => onNavigate(item.kind === "DECISION" ? "decisions" : "projects")} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border)" }}>Apri <ArrowRight size={13}/></button></article>)}</div> : <div className="rounded-2xl p-4 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><CheckCircle2 size={16} className="mb-2 inline" style={{ color: "var(--accent)" }}/> Nessun elemento critico rilevato dai criteri attuali. Puoi usare questo spazio per scegliere intenzionalmente la prossima priorità.</div>}
        </div>
        {(data.coverage.truncated.projects || data.coverage.truncated.tasks || data.coverage.truncated.decisions) && <p className="mt-3 text-[10px]" style={{ color: "var(--text-muted)" }}>Attenzione: alcune raccolte superano il limite di analisi; la sintesi è parziale.</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><span><CheckCircle2 size={12} className="mr-1 inline"/>Sola lettura · nessuna chiamata AI · nessuna scrittura</span><span>{new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.generatedAt))}</span></div>
        <p className="mt-2 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{data.methodology}</p>
      </>}
    </div>
  </section>;
}
