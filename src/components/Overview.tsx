"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, BrainCircuit, Compass, Lightbulb, Link2, Network, RefreshCw, Sparkles, Target, TrendingUp } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { toast } from "sonner";
import { NextAction } from "@/components/NextAction";
import { IntelligencePanel } from "@/components/IntelligencePanel";
import { WeeklyReview } from "@/components/WeeklyReview";
import { MemoryReview } from "@/components/MemoryReview";

const COLORS: Record<string, string> = { INTEREST: "#818cf8", SKILL: "#34d399", KNOWLEDGE: "#60a5fa", PROBLEM: "#fb7185", PROJECT: "#fbbf24", OPPORTUNITY: "#c084fc", GOAL: "#f472b6", CURIOSITY: "#22d3ee" };
const TYPE_LABELS: Record<string, string> = { INTEREST: "Interessi", SKILL: "Competenze", KNOWLEDGE: "Conoscenze", PROBLEM: "Problemi", PROJECT: "Progetti", OPPORTUNITY: "Opportunità", GOAL: "Obiettivi", CURIOSITY: "Curiosità" };

export function Overview({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [stats, setStats] = useState({ nodes: 0, edges: 0, opportunities: 0 });
  const [chartData, setChartData] = useState<any[]>([]);
  const [briefing, setBriefing] = useState("");
  const [loading, setLoading] = useState(true);
  const [insightsBusy, setInsightsBusy] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [resurfaceData, setResurfaceData] = useState<any>(null);
  const [radarData, setRadarData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/graph", { cache: "no-store" }).then(async r => r.ok ? r.json() : {}),
      fetch("/api/opportunities", { cache: "no-store" }).then(async r => r.ok ? r.json() : {}),
    ]).then(([graphData, oppData]) => {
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
    }).catch(() => toast.error("Non è stato possibile aggiornare le statistiche."))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const generateInsights = async () => {
    if (insightsBusy) return;
    setInsightsBusy(true);
    try {
      const requests = await Promise.all([
        fetch("/api/briefing", { method: "POST" }),
        fetch("/api/resurface"),
        fetch("/api/radar"),
      ]);
      const data = await Promise.all(requests.map(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Un suggerimento non è disponibile.");
        return body;
      }));
      setBriefing(typeof data[0].briefing === "string" ? data[0].briefing : "Aggiungi progetti e opportunità per ricevere un focus.");
      setResurfaceData(data[1].resurface || null);
      setRadarData(data[2].radar || null);
      setHasGenerated(true);
      toast.success("La tua analisi personale è aggiornata.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile generare i suggerimenti.");
    } finally { setInsightsBusy(false); }
  };

  const metrics = [
    { label: "Elementi del profilo", value: stats.nodes, detail: "La materia prima delle tue idee", icon: Network, tone: "violet" },
    { label: "Connessioni", value: stats.edges, detail: "Relazioni tra ciò che sai", icon: Link2, tone: "cyan" },
    { label: "Opportunità", value: stats.opportunities, detail: "Possibilità da trasformare", icon: Lightbulb, tone: "amber" },
  ];

  if (loading) {
    return <div className="space-y-6"><div className="h-64 rounded-[28px] animate-pulse" style={{ background: "var(--surface-soft)" }}/><div className="grid gap-4 md:grid-cols-3">{[0,1,2].map(i => <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ background: "var(--surface-soft)" }}/>)}</div></div>;
  }

  return (
    <div className="flex flex-col gap-6 animate-enter">
      <NextAction onNavigate={onNavigate}/>
      <IntelligencePanel/>
      <WeeklyReview/>
      <MemoryReview/>

      <section className="overview-intro relative overflow-hidden rounded-[26px] border p-5 md:p-7" style={{ borderColor: "var(--border)" }}>
        <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full blur-3xl opacity-20" style={{ background: "var(--accent)" }}/>
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.22em]" style={{ color: "var(--accent)" }}><Sparkles size={14}/> Il tuo sistema personale</div>
            <h2 className="text-2xl md:text-[34px] font-semibold tracking-[-.04em] leading-tight">Le tue idee. Le tue connessioni.<br className="hidden sm:block"/> <span className="overview-gradient-text">Le prossime possibilità.</span></h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>Un ambiente unico per trasformare interessi, conoscenze e intuizioni in progetti concreti. L'intelligenza del sistema cresce insieme ai dati che inserisci.</p>
          </div>
          <button onClick={generateInsights} disabled={insightsBusy} className="overview-ai-button">
            <span className="overview-ai-icon"><BrainCircuit size={17}/></span>
            <span className="text-left"><span className="block text-sm font-semibold">{insightsBusy ? "Analisi in corso…" : hasGenerated ? "Aggiorna analisi AI" : "Analizza il mio potenziale"}</span><span className="block text-[10px] opacity-65 mt-0.5">Collega i segnali e trova nuove direzioni</span></span>
            <RefreshCw size={15} className={insightsBusy ? "animate-spin" : ""}/>
          </button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Statistiche del profilo">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;
          return <div key={metric.label} className="overview-metric group">
            <div className="flex items-start justify-between"><div className={`overview-metric-icon ${metric.tone}`}><Icon size={18}/></div><span className="text-[10px] font-semibold tracking-[.16em]" style={{ color: "var(--text-muted)" }}>0{index + 1}</span></div>
            <div className="mt-5 flex items-end gap-2"><span className="text-3xl font-semibold tracking-[-.05em] tabular-nums">{metric.value}</span><span className="mb-1 text-[10px] uppercase tracking-[.14em]" style={{ color: "var(--text-muted)" }}>totale</span></div>
            <div className="mt-1 text-sm font-medium">{metric.label}</div><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{metric.detail}</p>
          </div>;
        })}
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
        <div className="overview-insight-card">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2"><div className="overview-small-icon"><Sparkles size={16}/></div><div><h3 className="text-sm font-semibold">Personal briefing</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Una lettura strategica del tuo momento</p></div></div>
            <span className="overview-status"><span/> {hasGenerated ? "Aggiornato" : "In attesa"}</span>
          </div>
          <div className="mt-6 min-h-[92px]">
            {briefing ? <p className="text-base md:text-lg leading-relaxed font-medium tracking-[-.015em]">{briefing}</p> : <div className="max-w-md"><p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>Avvia l'analisi per ricevere una sintesi dei tuoi progetti, delle competenze da sviluppare e delle opportunità più promettenti.</p><button onClick={generateInsights} disabled={insightsBusy} className="mt-4 inline-flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--accent)" }}>Genera il briefing <ArrowUpRight size={14}/></button></div>}
          </div>
          <div className="mt-5 flex items-center gap-2 border-t pt-4 text-[10px] uppercase tracking-[.15em]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><Activity size={13}/> Analisi di progetti · idee · competenze · conoscenze</div>
        </div>

        <div className="overview-profile-card">
          <div className="flex items-center justify-between"><div><h3 className="text-sm font-semibold">Mappa del profilo</h3><p className="text-[11px] mt-1" style={{ color: "var(--text-muted)" }}>Composizione delle tue conoscenze</p></div><Compass size={17} style={{ color: "var(--accent)" }}/></div>
          {chartData.length > 0 ? <div className="relative mt-2 h-[190px]">
            <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={78} paddingAngle={3} stroke="none">{chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[entry.name] || "#8884d8"}/>)}</Pie><Tooltip contentStyle={{ background: "var(--card)", borderColor: "var(--border)", borderRadius: 12, color: "var(--text)", fontSize: 12 }} formatter={(value: any, name: any) => [value, TYPE_LABELS[name] || name]}/></PieChart></ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-semibold tracking-tight">{stats.nodes}</span><span className="text-[9px] uppercase tracking-[.15em]" style={{ color: "var(--text-muted)" }}>elementi</span></div>
          </div> : <div className="flex h-[190px] flex-col items-center justify-center text-center"><Network size={25} style={{ color: "var(--text-muted)" }}/><p className="mt-3 max-w-[220px] text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>Aggiungi interessi, competenze e conoscenze per dare forma alla tua mappa.</p></div>}
          <div className="flex flex-wrap gap-x-3 gap-y-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>{chartData.slice(0,5).map(item => <span key={item.name} className="inline-flex items-center gap-1.5 text-[10px]" style={{ color: "var(--text-muted)" }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: COLORS[item.name] || "#8884d8" }}/>{TYPE_LABELS[item.name] || item.name}</span>)}</div>
        </div>
      </section>

      {(radarData || resurfaceData) && <section className="grid gap-4 md:grid-cols-2">
        {radarData && <article className="overview-discovery-card"><div className="flex items-center gap-2 text-cyan-500"><TrendingUp size={17}/><span className="text-[10px] font-bold uppercase tracking-[.18em]">Opportunity radar</span></div><h3 className="mt-4 text-lg font-semibold tracking-tight">{radarData.title}</h3><p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{radarData.description}</p><div className="mt-4 rounded-xl p-3 text-xs font-medium" style={{ background: "var(--surface-soft)" }}>Primo passo · {radarData.action}</div></article>}
        {resurfaceData && <article className="overview-discovery-card"><div className="flex items-center gap-2 text-violet-500"><BrainCircuit size={17}/><span className="text-[10px] font-bold uppercase tracking-[.18em]">Memoria attiva</span></div><h3 className="mt-4 text-lg font-semibold tracking-tight">Un'intuizione da riscoprire</h3><p className="mt-2 text-sm italic leading-relaxed" style={{ color: "var(--text-muted)" }}>“{resurfaceData.item}”</p><div className="mt-4 rounded-xl p-3 text-xs font-medium" style={{ background: "var(--surface-soft)" }}>{resurfaceData.question}</div></article>}
      </section>}

      <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--border)" }}>
        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Il sistema diventa più utile man mano che raccogli e colleghi informazioni significative.</p>
        <button onClick={() => onNavigate("graph")} className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--accent)" }}>Esplora la mappa <ArrowUpRight size={14}/></button>
      </div>
    </div>
  );
}
