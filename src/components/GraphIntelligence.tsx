"use client";

import { useEffect, useState } from "react";
import { Activity, CircleDot, GitBranch, Network, ShieldCheck, Sparkles } from "lucide-react";

type Intelligence = {
  totals: {
    nodes: number; approvedConnections: number; pendingConnections: number;
    trustedNodes: number; inferredNodes: number; isolatedNodes: number;
    memoryFacts: number; linkedMemoryFacts: number;
  };
  byType: Record<string, number>;
  hubs: { id: string; label: string; type: string; connections: number }[];
  isolated: { id: string; label: string; type: string }[];
};

const labels: Record<string, string> = {
  INTEREST: "Interessi", SKILL: "Competenze", KNOWLEDGE: "Conoscenze",
  PROBLEM: "Problemi", PROJECT: "Progetti", OPPORTUNITY: "Opportunità",
  GOAL: "Obiettivi", CURIOSITY: "Curiosità",
};

export function GraphIntelligence() {
  const [data, setData] = useState<Intelligence | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/intelligence/graph", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unavailable");
        return response.json();
      })
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  if (error) return null;
  if (!data) return <section className="rounded-3xl border p-5 animate-pulse" style={{ background: "var(--card)", borderColor: "var(--border)" }}><div className="h-5 w-48 rounded" style={{ background: "var(--surface-soft)" }}/><div className="mt-4 h-20 rounded-xl" style={{ background: "var(--surface-soft)" }}/></section>;

  const { totals } = data;
  const linkedPercent = totals.memoryFacts ? Math.round((totals.linkedMemoryFacts / totals.memoryFacts) * 100) : 0;
  const metrics = [
    { label: "Connessioni validate", value: totals.approvedConnections, icon: GitBranch },
    { label: "Nodi centrali", value: data.hubs.length, icon: Network },
    { label: "Fatti collegati", value: `${totals.linkedMemoryFacts}/${totals.memoryFacts}`, icon: ShieldCheck },
    { label: "Elementi isolati", value: totals.isolatedNodes, icon: CircleDot },
  ];

  return (
    <section className="rounded-3xl border p-5 md:p-6 space-y-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Sparkles size={14}/> GRAPH INTELLIGENCE</div>
          <h3 className="mt-2 text-lg font-semibold" style={{ color: "var(--text)" }}>La struttura nascosta del tuo profilo</h3>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Analisi deterministica: nessuna chiamata AI e nessun costo aggiuntivo.</p>
        </div>
        <span className="rounded-full border px-3 py-1 text-xs" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{totals.nodes} nodi · {totals.approvedConnections} legami validati</span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}>
          <div className="flex items-center justify-between gap-2"><span className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</span><Icon size={15} style={{ color: "var(--accent)" }}/></div>
          <div className="mt-2 text-2xl font-semibold tabular-nums" style={{ color: "var(--text)" }}>{value}</div>
        </div>)}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--text)" }}><Activity size={15}/> Nodi che connettono più idee</div>
          {data.hubs.length ? <div className="space-y-2">{data.hubs.map((node, index) => <div key={node.id} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2" style={{ background: "var(--surface-soft)" }}>
            <div className="min-w-0"><div className="truncate text-sm font-medium" style={{ color: "var(--text)" }}>{node.label}</div><div className="text-xs" style={{ color: "var(--text-muted)" }}>{labels[node.type] || node.type}</div></div>
            <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: "var(--accent)" }}>{node.connections} legami</span>
          </div>)}</div> : <p className="text-sm" style={{ color: "var(--text-muted)" }}>Collega alcuni elementi per scoprire i nodi centrali.</p>}
        </div>
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--text)" }}><CircleDot size={15}/> Elementi da connettere</div>
          {data.isolated.length ? <div className="space-y-2">{data.isolated.slice(0,5).map(node => <div key={node.id} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2" style={{ background: "var(--surface-soft)" }}>
            <span className="truncate text-sm" style={{ color: "var(--text)" }}>{node.label}</span><span className="shrink-0 text-xs" style={{ color: "var(--text-muted)" }}>{labels[node.type] || node.type}</span>
          </div>)}</div> : <p className="text-sm" style={{ color: "var(--text-muted)" }}>Ogni elemento ha almeno una connessione validata.</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
        <span>{totals.trustedNodes} elementi dichiarati/verificati · {totals.inferredNodes} inferiti o da verificare</span>
        <span>{linkedPercent}% dei fatti temporali collegati al grafo</span>
      </div>
      {totals.pendingConnections > 0 && <p className="text-xs" style={{ color: "var(--text-muted)" }}>{totals.pendingConnections} connessioni in attesa di revisione: non vengono conteggiate come legami validati.</p>}
    </section>
  );
}
