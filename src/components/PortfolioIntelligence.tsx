"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, CircleAlert, ClipboardList, FolderKanban, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";

type PortfolioData = {
  totals: {
    projects: number; activeProjects: number; completedProjects: number;
    projectsReadyToExecute: number; projectsNeedingFirstTask: number;
    projectsToReview: number; openTasks: number; completedTasks: number; orphanTasks: number;
  };
  items: Array<{
    id: string; name: string; status: string;
    state: "COMPLETED" | "READY_TO_EXECUTE" | "REVIEW_COMPLETION" | "NEEDS_FIRST_TASK";
    totalTasks: number; openTasks: number; completedTasks: number; completionPercent: number;
    hasPlan: boolean; milestoneCount: number; daysSinceUpdate: number | null;
    nextRecordedTask: { id: string; title: string } | null;
  }>;
  recommendations: Array<{ kind: string; title: string; detail: string }>;
  methodology: string;
};

const stateLabels = {
  READY_TO_EXECUTE: "Con attività aperte",
  NEEDS_FIRST_TASK: "Da scomporre",
  REVIEW_COMPLETION: "Da rivedere",
  COMPLETED: "Completato",
};

export function PortfolioIntelligence({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/intelligence/portfolio", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Analisi non disponibile.");
      setData(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analisi non disponibile.");
    } finally { setBusy(false); }
  }

  useEffect(() => { void load(); }, []);

  return (
    <section className="rounded-3xl border p-5 md:p-6 space-y-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest" style={{ color: "var(--accent)" }}><FolderKanban size={14}/> PORTFOLIO INTELLIGENCE</div>
          <h3 className="mt-2 text-lg font-semibold" style={{ color: "var(--text)" }}>Dalle idee ai progetti che avanzano</h3>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Una lettura strutturale del lavoro già registrato, senza inventare scadenze o priorità.</p>
        </div>
        <button onClick={load} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text)" }}><RefreshCw size={13}/>{busy ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>
      {error && <p className="text-sm" style={{ color: "var(--danger, #dc6868)" }}>{error}</p>}
      {busy && !data && <div className="h-28 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Progetti attivi", data.totals.activeProjects],
            ["Attività aperte", data.totals.openTasks],
            ["Pronti a proseguire", data.totals.projectsReadyToExecute],
            ["Da scomporre", data.totals.projectsNeedingFirstTask],
          ].map(([label, value]) => <div key={label} className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</div><div className="mt-2 text-2xl font-semibold tabular-nums" style={{ color: "var(--text)" }}>{value}</div></div>)}
        </div>
        {data.recommendations.length > 0 && <div className="space-y-2">{data.recommendations.map(item => <div key={item.kind} className="flex gap-3 rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><CircleAlert size={16} className="mt-0.5 shrink-0" style={{ color: "var(--accent)" }}/><div><div className="text-sm font-semibold" style={{ color: "var(--text)" }}>{item.title}</div><p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.detail}</p></div></div>)}</div>}
        {data.items.length > 0 ? <div className="space-y-3">
          {data.items.slice(0, 6).map(project => <article key={project.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
            <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h4 className="truncate text-sm font-semibold" style={{ color: "var(--text)" }}>{project.name}</h4><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{stateLabels[project.state]} · {project.totalTasks} attività · {project.hasPlan ? `${project.milestoneCount} milestone nel piano` : "Piano operativo non rilevato"}</p></div><span className="shrink-0 rounded-full px-2.5 py-1 text-[10px]" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{project.completionPercent}% completato</span></div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: `${project.completionPercent}%`, background: "var(--accent)" }}/></div>
            {project.nextRecordedTask && <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}><ClipboardList size={13} className="mr-1 inline"/>Attività aperta registrata: <strong style={{ color: "var(--text)" }}>{project.nextRecordedTask.title}</strong></p>}
            {project.daysSinceUpdate !== null && <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>Ultimo aggiornamento del progetto: {project.daysSinceUpdate === 0 ? "oggi" : `${project.daysSinceUpdate} giorni fa`}</p>}
          </article>)}
          {data.items.length > 6 && <p className="text-xs" style={{ color: "var(--text-muted)" }}>Visualizzati 6 di {data.items.length} progetti.</p>}
        </div> : <div className="rounded-2xl p-4 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non ci sono ancora progetti registrati. Quando ne creerai uno, qui troverai avanzamento e prossimi passi.</div>}
        {data.totals.orphanTasks > 0 && <p className="text-xs" style={{ color: "var(--text-muted)" }}><ShieldCheck size={13} className="mr-1 inline"/>Rilevate {data.totals.orphanTasks} attività con riferimento a un progetto assente. Nessun dato è stato modificato.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: "var(--border)" }}><span className="text-[11px]" style={{ color: "var(--text-muted)" }}><CheckCircle2 size={13} className="mr-1 inline"/>Analisi locale e deterministica · sola lettura</span><button onClick={() => onNavigate("work")} className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri progetti e attività <ArrowUpRight size={13}/></button></div>
        <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{data.methodology}</p>
      </>}
    </section>
  );
}
