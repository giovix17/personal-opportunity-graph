"use client";
import { useEffect, useState } from "react";
import { Network, Link2, Lightbulb, Sparkles, Brain, TrendingUp } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const COLORS: Record<string, string> = { INTEREST: "#6366f1", SKILL: "#10b981", KNOWLEDGE: "#3b82f6", PROBLEM: "#ef4444", PROJECT: "#f59e0b", OPPORTUNITY: "#8b5cf6", GOAL: "#ec4899", CURIOSITY: "#06b6d4" };

export function Overview() {
  const [stats, setStats] = useState({ nodes: 0, edges: 0, opportunities: 0 });
  const [chartData, setChartData] = useState<any[]>([]);
  const [briefing, setBriefing] = useState("");
  const [loading, setLoading] = useState(true);
  const [resurfaceData, setResurfaceData] = useState<any>(null);
  const [radarData, setRadarData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    const safeJson = async (url: string, init?: RequestInit) => {
      try {
        const response = await fetch(url, init);
        if (!response.ok) return {};
        return await response.json();
      } catch {
        return {};
      }
    };

    Promise.all([
      safeJson("/api/graph"),
      safeJson("/api/opportunities"),
      safeJson("/api/briefing", { method: "POST" }),
      safeJson("/api/resurface"),
      safeJson("/api/radar")
    ]).then(([graphData, oppData, briefData, resData, radarRes]) => {
      if (cancelled) return;
      const graphNodes = Array.isArray(graphData.nodes) ? graphData.nodes : [];
      const graphEdges = Array.isArray(graphData.edges) ? graphData.edges : [];
      const opportunities = Array.isArray(oppData.items) ? oppData.items : [];
      setStats({ nodes: graphNodes.length, edges: graphEdges.length, opportunities: opportunities.length });
      const counts = graphNodes.reduce((acc: Record<string, number>, node: any) => {
        acc[node.type] = (acc[node.type] || 0) + 1;
        return acc;
      }, {});
      setChartData(Object.entries(counts).map(([name, value]) => ({ name, value })));
      setBriefing(typeof briefData.briefing === "string" ? briefData.briefing : "");
      setResurfaceData(resData.resurface || null);
      setRadarData(radarRes.radar || null);
      setLoading(false);
    });

    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-3 h-24 rounded-xl border animate-pulse" style={{ background: "var(--card)", borderColor: "var(--border)" }}></div>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="p-6 rounded-xl border animate-pulse" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <div className="h-4 bg-zinc-700/50 rounded w-1/2 mb-4"></div><div className="h-10 bg-zinc-700/50 rounded w-1/3"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-enter">
      
      <div className="md:col-span-3 p-6 rounded-xl border relative overflow-hidden" style={{ background: "linear-gradient(90deg, rgba(99,102,241,0.1) 0%, rgba(24,24,27,0) 100%)", borderColor: "var(--border)" }}>
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-lg bg-indigo-500/20 text-indigo-400 shrink-0"><Sparkles size={24} /></div>
          <div>
            <h2 className="font-bold text-lg mb-1">Focus del Giorno</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{briefing}</p>
          </div>
        </div>
      </div>

      {radarData && (
        <div className="md:col-span-3 p-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 relative overflow-hidden">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0"><TrendingUp size={24} /></div>
            <div>
              <h2 className="font-bold text-lg mb-1">Opportunity Radar</h2>
              <p className="font-semibold text-sm text-emerald-400 mb-1">{radarData.title}</p>
              <p className="text-sm mb-2" style={{ color: "var(--text-muted)" }}>{radarData.description}</p>
              <p className="text-sm font-medium">Prossimo passo: {radarData.action}</p>
            </div>
          </div>
        </div>
      )}

      {resurfaceData && (
        <div className="md:col-span-3 p-6 rounded-xl border border-purple-500/30 bg-purple-500/5 relative overflow-hidden">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-lg bg-purple-500/20 text-purple-400 shrink-0"><Brain size={24} /></div>
            <div>
              <h2 className="font-bold text-lg mb-1">Dal tuo passato</h2>
              <p className="text-sm italic mb-2" style={{ color: "var(--text-muted)" }}>"{resurfaceData.item}"</p>
              <p className="text-sm font-medium">{resurfaceData.question}</p>
            </div>
          </div>
        </div>
      )}

      <div className="p-6 rounded-xl border glass-panel shadow-sm" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between text-sm mb-4" style={{ color: "var(--text-muted)" }}><span>Nodi nel Grafo</span><Network size={18} /></div>
        <div className="text-4xl font-bold">{stats.nodes}</div>
      </div>
      <div className="p-6 rounded-xl border glass-panel shadow-sm" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between text-sm mb-4" style={{ color: "var(--text-muted)" }}><span>Connessioni AI</span><Link2 size={18} /></div>
        <div className="text-4xl font-bold">{stats.edges}</div>
      </div>
      <div className="p-6 rounded-xl border glass-panel shadow-sm" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between text-sm mb-4" style={{ color: "var(--text-muted)" }}><span>Opportunità</span><Lightbulb size={18} /></div>
        <div className="text-4xl font-bold">{stats.opportunities}</div>
      </div>
      
      <div className="md:col-span-3 p-6 rounded-xl border glass-panel shadow-sm h-80" style={{ borderColor: "var(--border)" }}>
        <div className="font-semibold mb-4 text-lg">Distribuzione del Profilo</div>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} fill="#8884d8" label>
                {chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[entry.name] || "#8884d8"} />)}
              </Pie>
              <Tooltip contentStyle={{ background: "#18181b", borderColor: "#27272a", borderRadius: 8 }} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-sm" style={{ color: "var(--text-muted)" }}>Aggiungi nodi per vedere il grafico.</div>
        )}
      </div>
    </div>
  );
}