"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowUpRight, CalendarClock, CheckCircle2, ClipboardList, FolderKanban, RefreshCw, Target } from "lucide-react";

type FocusData = {
  counts: { dueDecisionReviews: number; longOpenTasks: number; projectsWithoutTasks: number; totalSuggestions: number };
  recommendations: Array<{
    id: string; kind: "DECISION" | "TASK" | "PROJECT";
    title: string; detail: string; reason: string;
    destination: "mission" | "work"; ageDays: number | null; confidence?: number;
  }>;
  methodology: string;
  coverage: { projectsAnalyzed: number; tasksAnalyzed: number; decisionsAnalyzed: number; truncated?: { projects: boolean; tasks: boolean; decisions: boolean } };
};

const kindLabel = { DECISION: "REVISIONE DECISIONALE", TASK: "ATTIVITÀ DA VERIFICARE", PROJECT: "PRIMO PASSO" };

export function ExecutionIntelligence({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [data, setData] = useState<FocusData | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/intelligence/execution-focus", { cache: "no-store" });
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
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Target size={14}/> EXECUTION INTELLIGENCE</div>
          <h3 className="mt-2 text-lg font-semibold" style={{ color: "var(--text)" }}>Dove conviene riportare l'attenzione</h3>
          <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--text-muted)" }}>Una coda di revisione costruita da date e attività realmente registrate, non da urgenze inventate.</p>
        </div>
        <button onClick={load} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text)" }}><RefreshCw size={13} className={busy ? "animate-spin" : ""}/>{busy ? "Analisi…" : "Aggiorna"}</button>
      </div>
      {error && <p className="text-sm" style={{ color: "var(--danger, #dc6868)" }}>{error}</p>}
      {busy && !data && <div className="h-28 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Decisioni da rivedere", value: data.counts.dueDecisionReviews, icon: CalendarClock },
            { label: "Attività datate", value: data.counts.longOpenTasks, icon: ClipboardList },
            { label: "Progetti senza passi", value: data.counts.projectsWithoutTasks, icon: FolderKanban },
          ].map(item => <div key={item.label} className="rounded-2xl p-3 md:p-4" style={{ background: "var(--surface-soft)" }}><item.icon size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums" style={{ color: "var(--text)" }}>{item.value}</div><div className="mt-1 text-[10px] leading-snug" style={{ color: "var(--text-muted)" }}>{item.label}</div></div>)}
        </div>
        {data.recommendations.length ? <div className="space-y-2">
          {data.recommendations.map((item, index) => <article key={item.kind + item.id} className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--border)" }}>
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2 text-[9px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}><span>{String(index + 1).padStart(2, "0")}</span><span>{kindLabel[item.kind]}</span></div>
              <h4 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{item.title}</h4>
              <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{item.detail}</p>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text)" }}>{item.reason}</p>
            </div>
            <button onClick={() => onNavigate(item.destination)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border)", color: "var(--text)" }}>Esamina <ArrowUpRight size={13}/></button>
          </article>)}
        </div> : <div className="rounded-2xl p-5 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><CheckCircle2 size={17} className="mb-2" style={{ color: "var(--accent)" }}/>Nessun elemento richiede una revisione secondo le regole attuali. Non significa che non ci siano altre priorità personali.</div>}
        {(data.coverage.truncated?.projects || data.coverage.truncated?.tasks || data.coverage.truncated?.decisions) && <p className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><AlertCircle size={13}/> Analisi parziale: almeno una raccolta supera il limite di lettura. Aggiorna dopo aver ridotto il volume o consulta le sezioni originali.</p>}
        <div className="border-t pt-3 text-[10px] leading-relaxed" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{data.methodology} · {data.coverage.projectsAnalyzed} progetti, {data.coverage.tasksAnalyzed} attività e {data.coverage.decisionsAnalyzed} decisioni analizzati.</div>
      </>}
    </section>
  );
}
