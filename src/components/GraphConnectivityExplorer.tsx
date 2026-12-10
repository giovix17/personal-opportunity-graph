"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertCircle, CircleDot, Network, RefreshCw, ShieldCheck, Waypoints } from "lucide-react";

type GraphData = {
  summary: { nodes: number; edges: number; isolatedNodes: number; unapprovedEdges: number; danglingEdges: number; componentCount: number; largestComponent: number; connectedShare: number };
  isolated: { id: string; label: string; type: string; confidence: string }[];
  hubs: { id: string; label: string; type: string; degree: number; approvedDegree: number }[];
  coverage: { truncated: boolean; nodeLimit: number; edgeLimit: number; totalNodes: number; totalEdges: number };
  methodology: string; generatedAt: string;
};

export function GraphConnectivityExplorer() {
  const [data,setData] = useState<GraphData|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/intelligence/graph-connectivity",{cache:"no-store"});
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Analisi non disponibile.");
      setData(body as GraphData);
    } catch (err) { setError(err instanceof Error ? err.message : "Analisi non disponibile."); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{void load();},[load]);

  return <section className="overflow-hidden rounded-3xl border" style={{background:"var(--card)",borderColor:"var(--border)"}} aria-labelledby="graph-connectivity-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{background:"var(--surface-soft)",color:"var(--accent)"}}><Waypoints size={19}/></span><div><div className="text-[10px] font-semibold tracking-[.18em]" style={{color:"var(--accent)"}}>KNOWLEDGE GRAPH INTELLIGENCE</div><h3 id="graph-connectivity-title" className="mt-1 text-lg font-semibold">Struttura e connessioni del grafo</h3><p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Individua nodi isolati, gruppi separati e collegamenti da verificare.</p></div></div>
        <button type="button" onClick={()=>void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{borderColor:"var(--border)"}}><RefreshCw size={13} className={loading?"animate-spin":""}/>Aggiorna</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl p-3 text-xs" style={{background:"var(--surface-soft)",color:"var(--text-muted)"}}>{error}</p>}
      {loading && !data && <div className="mt-5 h-44 animate-pulse rounded-2xl" style={{background:"var(--surface-soft)"}}/>}
      {data && <>
        <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
          {[
            {label:"Nodi analizzati",value:data.summary.nodes,icon:CircleDot},
            {label:"Connessioni",value:data.summary.edges,icon:Network},
            {label:"Nodi isolati",value:data.summary.isolatedNodes,icon:AlertCircle},
            {label:"Componenti",value:data.summary.componentCount,icon:Activity},
          ].map(item=>{const Icon=item.icon;return <div key={item.label} className="rounded-2xl p-3" style={{background:"var(--surface-soft)"}}><Icon size={15} style={{color:"var(--accent)"}}/><div className="mt-2 text-xl font-semibold tabular-nums">{item.value.toLocaleString("it-IT")}</div><div className="mt-1 text-[10px]" style={{color:"var(--text-muted)"}}>{item.label}</div></div>;})}
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border p-4" style={{borderColor:"var(--border)"}}><div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={15}/> Integrità delle relazioni</div><div className="mt-3 space-y-3 text-xs"><div className="flex justify-between"><span style={{color:"var(--text-muted)"}}>Relazioni non approvate</span><strong>{data.summary.unapprovedEdges}</strong></div><div className="flex justify-between"><span style={{color:"var(--text-muted)"}}>Riferimenti orfani</span><strong>{data.summary.danglingEdges}</strong></div><div className="flex justify-between"><span style={{color:"var(--text-muted)"}}>Dimensione componente maggiore</span><strong>{data.summary.largestComponent}</strong></div><div className="flex justify-between"><span style={{color:"var(--text-muted)"}}>Quota nel gruppo maggiore</span><strong>{data.summary.connectedShare}%</strong></div></div></div>
          <div className="rounded-2xl border p-4" style={{borderColor:"var(--border)"}}><div className="flex items-center gap-2 text-sm font-semibold"><Network size={15}/> Nodi più connessi</div><div className="mt-3 space-y-2">{data.hubs.length?data.hubs.slice(0,6).map(node=><div key={node.id} className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0 flex-1 truncate">{node.label}<span className="ml-1 text-[10px]" style={{color:"var(--text-muted)"}}>· {node.type}</span></span><strong className="tabular-nums">{node.degree}<span className="ml-1 text-[9px] font-normal" style={{color:"var(--text-muted)"}}>link</span></strong></div>):<p className="text-xs" style={{color:"var(--text-muted)"}}>Non ci sono ancora connessioni.</p>}</div></div>
        </div>
        <div className="mt-4 rounded-2xl p-4" style={{background:"var(--surface-soft)"}}><div className="text-sm font-semibold">Nodi da collegare o rivedere</div><p className="mt-1 text-[10px]" style={{color:"var(--text-muted)"}}>Elementi senza connessioni registrate nel campione.</p>{data.isolated.length?<div className="mt-3 flex flex-wrap gap-2">{data.isolated.map(node=><span key={node.id} className="rounded-lg border px-2.5 py-1.5 text-[10px]" style={{borderColor:"var(--border)"}}>{node.label}<span className="ml-1" style={{color:"var(--text-muted)"}}>· {node.type}</span></span>)}</div>:<p className="mt-2 text-xs" style={{color:"var(--text-muted)"}}>Nessun nodo isolato nel campione.</p>}</div>
        {data.coverage.truncated && <p className="mt-3 text-[10px]" style={{color:"var(--text-muted)"}}>Campione parziale: {data.coverage.totalNodes.toLocaleString("it-IT")} nodi e {data.coverage.totalEdges.toLocaleString("it-IT")} relazioni totali; analizzati rispettivamente fino a {data.coverage.nodeLimit} e {data.coverage.edgeLimit}.</p>}
        <p className="mt-4 border-t pt-3 text-[10px] leading-5" style={{borderColor:"var(--border)",color:"var(--text-muted)"}}>{data.methodology}<span className="mt-1 block">Analisi aggiornata: {new Date(data.generatedAt).toLocaleString("it-IT")} · sola lettura</span></p>
      </>}
    </div>
  </section>;
}
