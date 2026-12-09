"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, Database, RefreshCw, ShieldCheck, Sparkles, Target } from "lucide-react";

type Signal = { id: string; label: string; count: number; severity: "attention" | "review" | "info" | "clear"; description: string; examples: { title: string; detail: string; date: string | null }[] };
type Data = {
  summary: { facts: number; confirmed: number; proposed: number; nodes: number; edges: number; approvedEdges: number; openContradictions: number; memoryRelations: number; skillGaps: number; skills: number };
  signals: Signal[];
  skillGaps: { name: string; category: string; currentLevel: number; targetLevel: number; gap: number }[];
  qualityScore: number | null;
  generatedAt: string;
  methodology: string;
};

const signalIcon = (severity: Signal["severity"]) => severity === "attention" ? AlertTriangle : severity === "clear" ? CheckCircle2 : CircleHelp;

export function KnowledgeQualityExplorer() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/intelligence/knowledge-quality", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Analisi non disponibile.");
      setData(body as Data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analisi non disponibile.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="knowledge-quality-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><ShieldCheck size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>KNOWLEDGE QUALITY & GAP EXPLORER</div><h3 id="knowledge-quality-title" className="mt-1 text-lg font-semibold">Quanto è solida la tua base di conoscenza?</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Verifiche, fonti, contraddizioni, connessioni e competenze da sviluppare.</p></div>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>Aggiorna</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{error}</p>}
      {loading && !data && <div className="mt-5 h-52 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><Database size={14}/> Fatti attivi</div><div className="mt-2 text-2xl font-semibold tabular-nums">{data.summary.facts.toLocaleString("it-IT")}</div><p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>{data.summary.confirmed} confermati · {data.summary.proposed} proposti</p></div>
          <div className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><ShieldCheck size={14}/> Quota confermata</div><div className="mt-2 text-2xl font-semibold tabular-nums">{data.qualityScore === null ? "—" : `${data.qualityScore}%`}</div><p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>Stato registrato, non verifica della verità</p></div>
          <div className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><AlertTriangle size={14}/> Contraddizioni aperte</div><div className="mt-2 text-2xl font-semibold tabular-nums">{data.summary.openContradictions}</div><p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>Da risolvere esplicitamente</p></div>
          <div className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}><Target size={14}/> Skill gap</div><div className="mt-2 text-2xl font-semibold tabular-nums">{data.summary.skillGaps}</div><p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>Competenze sotto il livello-obiettivo</p></div>
        </div>
        <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Sparkles size={15}/> Dove intervenire</div>
            <div className="space-y-2">
              {data.signals.map(signal => {
                const Icon = signalIcon(signal.severity);
                return <details key={signal.id} className="rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}>
                  <summary className="flex cursor-pointer list-none items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--surface-soft)", color: signal.severity === "attention" ? "var(--danger, #dc6b5d)" : "var(--text-muted)" }}><Icon size={15}/></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{signal.label}</span><span className="mt-0.5 block text-[11px]" style={{ color: "var(--text-muted)" }}>{signal.description}</span></span>
                    <span className="text-lg font-semibold tabular-nums">{signal.count}</span>
                  </summary>
                  {signal.examples.length > 0 && <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>{signal.examples.map((item, index) => <div key={`${signal.id}-${index}`} className="text-xs"><strong>{item.title}</strong><p className="mt-0.5" style={{ color: "var(--text-muted)" }}>{item.detail}</p></div>)}</div>}
                </details>;
              })}
            </div>
          </div>
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Target size={15}/> Competenze da far crescere</div>
            {data.skillGaps.length ? <div className="space-y-3">{data.skillGaps.map(skill => <div key={skill.name}><div className="flex items-center justify-between gap-2 text-xs"><span className="font-medium">{skill.name}</span><span className="tabular-nums" style={{ color: "var(--text-muted)" }}>{skill.currentLevel}/5 → {skill.targetLevel}/5</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, skill.currentLevel / Math.max(1, skill.targetLevel) * 100)}%`, background: "var(--accent)" }}/></div><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{skill.category} · gap {skill.gap}</p></div>)}</div> : <p className="rounded-xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non risultano skill sotto il livello-obiettivo registrato.</p>}
            <div className="mt-5 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="text-xs font-semibold">Grafo e relazioni</div><div className="mt-2 grid grid-cols-2 gap-3 text-xs"><div><strong className="text-lg tabular-nums">{data.summary.nodes}</strong><p style={{ color: "var(--text-muted)" }}>Nodi</p></div><div><strong className="text-lg tabular-nums">{data.summary.edges}</strong><p style={{ color: "var(--text-muted)" }}>Connessioni</p></div><div><strong className="text-lg tabular-nums">{data.summary.approvedEdges}</strong><p style={{ color: "var(--text-muted)" }}>Approvate</p></div><div><strong className="text-lg tabular-nums">{data.summary.memoryRelations}</strong><p style={{ color: "var(--text-muted)" }}>Relazioni memoria</p></div></div></div>
          </div>
        </div>
        <p className="mt-5 border-t pt-4 text-[11px] leading-relaxed" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{data.methodology}</p>
        <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>Analisi aggiornata: {new Date(data.generatedAt).toLocaleString("it-IT")} · sola lettura</p>
      </>}
    </div>
  </section>;
}
