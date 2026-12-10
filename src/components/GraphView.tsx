"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ReactFlow, Background, Controls, MiniMap, useNodesState, useEdgesState, addEdge, Connection, Edge } from "@xyflow/react";
import dagre from "@dagrejs/dagre";
import "@xyflow/react/dist/style.css";
import { Filter, X, Edit2, Trash2, Sparkles, Network } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { GraphIntelligence } from "@/components/GraphIntelligence";
import { toast } from "sonner";

const COLORS: Record<string, string> = { INTEREST: "#6366f1", SKILL: "#10b981", KNOWLEDGE: "#3b82f6", PROBLEM: "#ef4444", PROJECT: "#f59e0b", OPPORTUNITY: "#8b5cf6", GOAL: "#ec4899", CURIOSITY: "#06b6d4" };
const nodeWidth = 150, nodeHeight = 40;

const getLayoutedElements = (nodes: any[], edges: any[], direction = 'TB') => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: direction });
  nodes.forEach((node) => dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight }));
  edges.forEach((edge) => dagreGraph.setEdge(edge.source, edge.target));
  dagre.layout(dagreGraph);
  return nodes.map((node) => {
    const pos = dagreGraph.node(node.id);
    return { ...node, position: { x: pos.x - nodeWidth / 2, y: pos.y - nodeHeight / 2 } };
  });
};

export function GraphView({ focusNodeId }: { focusNodeId?: string }) {
  const [allNodes, setAllNodes] = useState<any[]>([]);
  const [allEdges, setAllEdges] = useState<any[]>([]);
  const [nodes, setNodes, onNodesChange] = useNodesState<any>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<any>([]);
  const [label, setLabel] = useState(""); const [type, setType] = useState("INTEREST");
  const [busy, setBusy] = useState(false); const [filter, setFilter] = useState<string>("ALL");
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [darkMode, setDarkMode] = useState(true);
  const lastFocusedNodeRef = useRef<string | null>(null);

  useEffect(() => {
    const updateTheme = () => setDarkMode(document.documentElement.classList.contains("dark"));
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const load = async () => {
    try {
      const r = await fetch("/api/graph", { cache: "no-store" });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Grafo non disponibile");
      setAllNodes(Array.isArray(data.nodes) ? data.nodes : []);
      setAllEdges(Array.isArray(data.edges) ? data.edges : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento del grafo.");
    }
  };
  useEffect(() => { load(); }, []);

  useEffect(() => {
    let filteredNodes = filter === "ALL" ? allNodes : allNodes.filter(n => n.type === filter);
    const filteredIds = new Set(filteredNodes.map(n => n.id));
    let rfNodes = filteredNodes.map((n: any) => ({
      id: n.id, position: { x: n.x || 0, y: n.y || 0 }, data: { label: n.label, ...n },
      style: { background: COLORS[n.type] || "#6366f1", color: "#fff", borderRadius: 8, padding: 8, fontSize: 12 },
    }));
    let rfEdges = allEdges.filter(e => filteredIds.has(e.sourceId) && filteredIds.has(e.targetId)).map((e: any) => ({
      id: e.id, source: e.sourceId, target: e.targetId, label: e.approved ? "" : "AI",
      animated: !e.approved, style: { stroke: e.approved ? "#6b7280" : "#f59e0b", strokeDasharray: e.approved ? "" : "5 5" },
    }));
    if (rfNodes.some(n => n.position.x === 0)) rfNodes = getLayoutedElements(rfNodes, rfEdges);
    setNodes(rfNodes); setEdges(rfEdges);
  }, [filter, allNodes, allEdges, setNodes, setEdges]);

  useEffect(() => {
    if (!focusNodeId) {
      lastFocusedNodeRef.current = null;
      return;
    }
    if (lastFocusedNodeRef.current === focusNodeId) return;
    setSelectedNode(null);
    const target = allNodes.find(node => node.id === focusNodeId);
    if (!target) return;
    lastFocusedNodeRef.current = focusNodeId;
    setFilter("ALL");
    setSelectedNode({ id: target.id, data: { ...target } });
  }, [allNodes, focusNodeId]);

  const onNodeDragStop = useCallback(async (event: any, node: any) => {
    try {
      const response = await fetch("/api/graph", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: node.id, x: node.position.x, y: node.position.y }) });
      if (!response.ok) throw new Error();
    } catch {
      toast.error("Non è stato possibile salvare la posizione del nodo.");
    }
  }, []);

  const addNode = async () => {
    if (!label.trim() || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/graph", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, label, description: "" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Non è stato possibile aggiungere il nodo.");
      setLabel("");
      await load();
      toast.success("Nodo aggiunto.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante l'aggiunta.");
    } finally { setBusy(false); }
  };

  const discover = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/graph/discover", { method: "POST" });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || "Analisi non riuscita.");
      toast.success(result.message || `Proposte ${result.added} connessioni.`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante l'analisi.");
    } finally { setBusy(false); }
  };

  const approveSuggestions = async () => {
    const pending = allEdges.filter(edge => !edge.approved && edge.confidence === "AI_SUGGESTED");
    if (!pending.length) return toast.info("Non ci sono connessioni da approvare.");
    setBusy(true);
    try {
      const results = await Promise.all(pending.map(edge => fetch("/api/graph/edge", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: edge.id, approved: true }),
      })));
      if (results.some(response => !response.ok)) throw new Error();
      await load();
      toast.success(`${pending.length} connessioni approvate.`);
    } catch {
      toast.error("Non è stato possibile approvare tutte le connessioni.");
      await load();
    } finally { setBusy(false); }
  };

  const saveNode = async () => {
    try {
      const response = await fetch("/api/graph/node", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selectedNode.id, label: selectedNode.data.label, description: selectedNode.data.description || "" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito.");
      setSelectedNode(null); await load(); toast.success("Nodo aggiornato.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore nel salvataggio."); }
  };

  const deleteNode = async () => {
    if (!confirm("Eliminare questo nodo e le sue connessioni?")) return;
    try {
      const response = await fetch("/api/graph/node", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selectedNode.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Eliminazione non riuscita.");
      setSelectedNode(null);
      await load();
      toast.success("Nodo eliminato.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante la rimozione.");
    }
  };

  return (
    <div className="workspace-page animate-enter">
      <SectionHeader eyebrow="Profilo e relazioni" title="Mappa personale" description="Visualizza interessi, competenze, conoscenze, obiettivi e opportunità, poi collega i concetti per far emergere nuove direzioni." icon={<Network size={20}/>} actions={<span className="rounded-full border px-3 py-1.5 text-xs" style={{borderColor:"var(--border)",color:"var(--text-muted)"}}>{allNodes.length} elementi · {allEdges.length} connessioni</span>}/>
      <GraphIntelligence nodes={allNodes} edges={allEdges}/>
      <div className="flex gap-2 flex-wrap items-center rounded-2xl border p-3 shadow-sm z-10" style={{background:"var(--card)",borderColor:"var(--border)"}}>
        <select value={type} onChange={(e) => setType(e.target.value)} className="px-3 py-2 rounded text-sm border" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>{Object.entries({INTEREST:"Interesse",SKILL:"Competenza",KNOWLEDGE:"Conoscenza",PROBLEM:"Problema",PROJECT:"Progetto",OPPORTUNITY:"Opportunità",GOAL:"Obiettivo",CURIOSITY:"Curiosità"}).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nuovo nodo..." onKeyDown={(e) => e.key === "Enter" && addNode()} className="px-3 py-2 rounded text-sm border flex-1 min-w-[200px]" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
        <button onClick={addNode} disabled={busy} className="px-4 py-2 rounded text-sm font-medium text-white" style={{ background: "var(--accent)" }}>Aggiungi</button>
        <div className="flex items-center gap-2 ml-4">
          <Filter size={16} style={{ color: "var(--text-muted)" }}/>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="px-3 py-2 rounded text-sm border" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
            <option value="ALL">Tutte le categorie</option>{Object.entries({INTEREST:"Interessi",SKILL:"Competenze",KNOWLEDGE:"Conoscenze",PROBLEM:"Problemi",PROJECT:"Progetti",OPPORTUNITY:"Opportunità",GOAL:"Obiettivi",CURIOSITY:"Curiosità"}).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button onClick={approveSuggestions} disabled={busy || !allEdges.some(edge => !edge.approved && edge.confidence === "AI_SUGGESTED")} className="px-3 py-2 rounded text-sm font-medium border disabled:opacity-40" style={{ borderColor: "var(--border)" }}>Approva suggerimenti ({allEdges.filter(edge => !edge.approved && edge.confidence === "AI_SUGGESTED").length})</button>
        <button onClick={discover} disabled={busy} className="px-4 py-2 rounded text-sm font-medium text-white ml-auto" style={{ background: "var(--accent)" }}>{busy ? "Analisi..." : "Scopri connessioni"}</button>
      </div>

      <div className="graph-canvas rounded-2xl overflow-hidden border shadow-sm relative" style={{ borderColor: "var(--border)", minHeight: 560, height: "min(68vh, 820px)" }}>
        <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onNodeDragStop={onNodeDragStop} onNodeClick={(_, n) => setSelectedNode(n)} fitView colorMode={darkMode ? "dark" : "light"}>
          <Background gap={16} /><Controls /><MiniMap />
        </ReactFlow>

        {/* PANNELLO INSPECTOR */}
        {selectedNode && (
          <div className="absolute top-4 right-4 w-[min(20rem,calc(100%-2rem))] bg-[var(--card)] border rounded-xl shadow-2xl p-4 flex flex-col gap-3 z-50" style={{ borderColor: "var(--border)" }}>
            <div className="flex justify-between items-center border-b pb-2" style={{ borderColor: "var(--border)" }}>
              <span className="font-bold text-sm">Dettagli Nodo</span>
              <button onClick={() => setSelectedNode(null)} className="p-1 hover:bg-zinc-800 rounded"><X size={16}/></button>
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>Tipo</label>
              <div className="text-sm font-mono px-2 py-1 rounded bg-indigo-500/10 text-indigo-400 inline-block mt-1">{selectedNode.data.type}</div>
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>Nome</label>
              <input value={selectedNode.data.label} onChange={e => setSelectedNode({...selectedNode, data: {...selectedNode.data, label: e.target.value}})} className="w-full px-3 py-2 mt-1 rounded text-sm border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
            </div>
            <div className="flex gap-2 mb-2"><button onClick={async () => { setBusy(true); const r = await fetch("/api/graph/expand", { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ nodeId: selectedNode.id, nodeLabel: selectedNode.data.label }) }); const d = await r.json(); if(d.ok) { toast.success(`${d.count} nuove idee generate!`); setSelectedNode(null); load(); } else toast.error(d.error); setBusy(false); }} disabled={busy} className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded text-sm font-medium text-white" style={{ background: "#8b5cf6" }}><Sparkles size={14}/> Espandi con AI</button></div>
            <div className="flex gap-2 mt-2">
              <button onClick={saveNode} className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded text-sm font-medium text-white" style={{ background: "var(--accent)" }}><Edit2 size={14}/> Salva</button>
              <button onClick={deleteNode} className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded text-sm font-medium text-white bg-red-500 hover:bg-red-600"><Trash2 size={14}/> Elimina</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}