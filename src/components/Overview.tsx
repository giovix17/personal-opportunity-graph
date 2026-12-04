"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, BrainCircuit, Compass, Lightbulb, Link2, Network, Sparkles, Target, TrendingUp, Zap, Plus, FolderKanban, BookOpen, GraduationCap, ChevronDown } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { toast } from "sonner";
import { NextAction } from "@/components/NextAction";
import { IntelligencePanel } from "@/components/IntelligencePanel";
import { WeeklyReview } from "@/components/WeeklyReview";
import { MemoryReview } from "@/components/MemoryReview";
import { TemporalMemoryReview } from "@/components/TemporalMemoryReview";
import { ProfileReadiness } from "@/components/ProfileReadiness";
import { GraphIntelligence } from "@/components/GraphIntelligence";
import { OpportunityIntelligence } from "@/components/OpportunityIntelligence";
import { PortfolioIntelligence } from "@/components/PortfolioIntelligence";
import { ExecutionIntelligence } from "@/components/ExecutionIntelligence";
import { DecisionLearningIntelligence } from "@/components/DecisionLearningIntelligence";

const COLORS: Record<string, string> = { INTEREST: "#a78bfa", SKILL: "#34d399", KNOWLEDGE: "#60a5fa", PROBLEM: "#fb7185", PROJECT: "#fbbf24", OPPORTUNITY: "#c084fc", GOAL: "#f472b6", CURIOSITY: "#22d3ee" };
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
  const [dateLabel, setDateLabel] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);

  useEffect(() => {
    setDateLabel(new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()));
    let cancelled = false;
    Promise.all([
      fetch("/api/graph", { cache: "no-store" }).then(async r => r.ok ? r.json() : {}),
      fetch("/api/opportunities", { cache: "no-store" }).then(async r => r.ok ? r.json() : {}),
    ]).then(([graphData, oppData]) => {
      if (cancelled) return;
      const nodes = Array.isArray(graphData.nodes) ? graphData.nodes : [];
      const edges = Array.isArray(graphData.edges) ? graphData.edges : [];
      const opportunities = Array.isArray(oppData.items) ? oppData.items : [];
      setStats({ nodes: nodes.length, edges: edges.length, opportunities: opportunities.length });
      const counts = nodes.reduce((acc: Record<string, number>, node: any) => { acc[node.type] = (acc[node.type] || 0) + 1; return acc; }, {});
      setChartData(Object.entries(counts).map(([name, value]) => ({ name, value })));
    }).catch(() => toast.error("Non è stato possibile aggiornare le statistiche."))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const generateInsights = async () => {
    if (insightsBusy) return;
    setInsightsBusy(true);
    try {
      const responses = await Promise.all([fetch("/api/briefing", { method: "POST" }), fetch("/api/resurface"), fetch("/api/radar")]);
      const data = await Promise.all(responses.map(async response => {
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
    { label: "Elementi del profilo", value: stats.nodes, detail: "Interessi, idee e conoscenze", icon: Network, tone: "violet", target: "graph" },
    { label: "Connessioni", value: stats.edges, detail: "Relazioni che creano valore", icon: Link2, tone: "cyan", target: "graph" },
    { label: "Opportunità", value: stats.opportunities, detail: "Possibilità da esplorare", icon: Lightbulb, tone: "amber", target: "opportunities" },
  ];

  if (loading) return <div className="space-y-6"><div className="h-72 rounded-[30px] animate-pulse" style={{ background: "var(--surface-soft)" }}/><div className="grid gap-4 md:grid-cols-3">{[0,1,2].map(i => <div key={i} className="h-36 rounded-2xl animate-pulse" style={{ background: "var(--surface-soft)" }}/>)}</div></div>;

  return (
    <div className="overview-v2 animate-enter">
      <section className="command-hero">
        <div className="command-hero-grid"/>
        <div className="command-orbit command-orbit-one"/><div className="command-orbit command-orbit-two"/>
        <div className="command-hero-content">
          <div className="command-kicker"><span className="command-live-dot"/>{dateLabel || "IL TUO SPAZIO PERSONALE"} <span className="command-kicker-divider">/</span> PERSONAL INTELLIGENCE</div>
          <div className="command-headline-wrap">
            <div className="min-w-0">
              <h2 className="command-headline">Dai forma alle tue<br/><span>prossime possibilità.</span></h2>
              <p className="command-subtitle">Un sistema che mette in relazione ciò che sai, ciò che ami e ciò che vuoi realizzare. Ogni informazione può diventare il punto di partenza di qualcosa di grande.</p>
              <div className="command-actions">
                <button onClick={() => onNavigate("creation")} className="command-primary"><Plus size={16}/> Cattura un'idea <ArrowUpRight size={15}/></button>
                <button onClick={() => onNavigate("graph")} className="command-secondary"><Network size={16}/> Esplora la tua mappa</button>
              </div>
            </div>
            <div className="command-visual" aria-hidden="true">
              <div className="command-visual-glow"/>
              <div className="command-visual-ring ring-a"/><div className="command-visual-ring ring-b"/><div className="command-visual-ring ring-c"/>
              <div className="command-node node-center"><BrainCircuit size={27}/></div>
              <div className="command-node node-top"><Lightbulb size={17}/></div>
              <div className="command-node node-right"><Target size={17}/></div>
              <div className="command-node node-bottom"><Zap size={17}/></div>
              <div className="command-node node-left"><Compass size={17}/></div>
              <div className="command-connector connector-a"/><div className="command-connector connector-b"/><div className="command-connector connector-c"/><div className="command-connector connector-d"/>
            </div>
          </div>
          <div className="command-bottomline"><span><Sparkles size={13}/> IL TUO SECONDO CERVELLO, IN EVOLUZIONE</span><span className="command-encrypted">PRIVATE WORKSPACE <span>•</span> YOUR DATA</span></div>
        </div>
      </section>

      <div className="command-section-label"><div><span className="command-section-index">01</span><span>Il tuo prossimo passo</span></div><span className="command-section-hint">Una sola priorità concreta alla volta</span></div>
      <NextAction onNavigate={onNavigate}/>
      <div className="command-section-label"><div><span className="command-section-index">02</span><span>Accesso rapido</span></div><span className="command-section-hint">Le aree per passare subito all’azione</span></div>
      <section className="command-launchpad">
        {[
          { id: "work", icon: FolderKanban, title: "Realizza", text: "Porta avanti i tuoi progetti", color: "violet" },
          { id: "growth", icon: GraduationCap, title: "Evolvi", text: "Sviluppa competenze strategiche", color: "green" },
          { id: "knowledge", icon: BookOpen, title: "Connetti", text: "Costruisci la tua base di conoscenza", color: "blue" },
          { id: "opportunities", icon: Lightbulb, title: "Scopri", text: "Individua nuove opportunità", color: "amber" },
        ].map(item => { const Icon = item.icon; return <button key={item.id} onClick={() => onNavigate(item.id)} className="command-launch-item"><span className={`command-launch-icon ${item.color}`}><Icon size={18}/></span><span><strong>{item.title}</strong><small>{item.text}</small></span><ArrowUpRight size={15} className="command-launch-arrow"/></button>; })}
      </section>
      <div className="command-section-label"><div><span className="command-section-index">03</span><span>Il tuo ecosistema</span></div><span className="command-section-hint">Una visione d’insieme, aggiornata in tempo reale</span></div>
      <section className="command-metrics" aria-label="Statistiche del profilo">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;
          return <button key={metric.label} onClick={() => onNavigate(metric.target)} className={`command-metric metric-${metric.tone}`}>
            <div className="command-metric-top"><span className="command-metric-icon"><Icon size={18}/></span><span className="command-metric-index">0{index + 1} <ArrowUpRight size={13}/></span></div>
            <div className="command-metric-value">{metric.value.toLocaleString("it-IT")}</div>
            <div className="command-metric-label">{metric.label}</div>
            <div className="command-metric-detail">{metric.detail}</div>
            <div className="command-metric-track"><span style={{ width: `${Math.min(100, metric.value ? 22 + metric.value * 4 : 4)}%` }}/></div>
          </button>;
        })}
      </section>

      <section className="overview-foldout">
        <button type="button" className="overview-foldout-trigger" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen(value => !value)}>
          <span><span className="overview-foldout-icon"><BrainCircuit size={17}/></span><span><strong>Analisi intelligenti</strong><small>Profilo, connessioni, opportunità, progetti e decisioni</small></span></span>
          <span className="overview-foldout-meta">{advancedOpen ? "Nascondi" : "Esplora"} <ChevronDown size={16} className={advancedOpen ? "overview-foldout-chevron is-open" : "overview-foldout-chevron"}/></span>
        </button>
        {advancedOpen && <div className="overview-foldout-content">
          <ProfileReadiness />
          <GraphIntelligence />
          <OpportunityIntelligence />
          <PortfolioIntelligence onNavigate={onNavigate} />
          <ExecutionIntelligence onNavigate={onNavigate} />
          <DecisionLearningIntelligence onNavigate={onNavigate} />
        </div>}
      </section>

      <div className="command-section-label"><div><span className="command-section-index">04</span><span>Intelligenza e direzione</span></div><span className="command-section-hint">Dai dati a decisioni migliori</span></div>
      <section className="command-intelligence-grid">
        <article className="command-briefing">
          <div className="command-card-top"><div className="command-card-title"><span className="command-card-icon"><BrainCircuit size={17}/></span><div><h3>Il tuo briefing</h3><p>Una lettura strategica del tuo momento</p></div></div><span className={`command-status ${hasGenerated ? "is-ready" : ""}`}><i/>{hasGenerated ? "AGGIORNATO" : "IN ATTESA"}</span></div>
          <div className="command-briefing-body">{briefing ? <p>{briefing}</p> : <div className="command-briefing-empty"><div className="command-empty-orb"><Sparkles size={21}/></div><div><strong>La prossima intuizione potrebbe essere già nei tuoi dati.</strong><p>Analizza progetti, idee e competenze per individuare connessioni e nuove direzioni.</p></div></div>}</div>
          <button onClick={generateInsights} disabled={insightsBusy} className="command-ai-action"><span className="command-ai-action-icon"><Sparkles size={15}/></span>{insightsBusy ? "Sto collegando i segnali…" : hasGenerated ? "Aggiorna la mia analisi" : "Analizza il mio potenziale"}<ArrowUpRight size={15}/></button>
        </article>
        <article className="command-profile">
          <div className="command-card-top"><div className="command-card-title"><span className="command-card-icon profile-icon"><Compass size={17}/></span><div><h3>La tua composizione</h3><p>Come si distribuisce il tuo profilo</p></div></div><button onClick={() => onNavigate("graph")} className="command-icon-link" aria-label="Apri mappa"><ArrowUpRight size={16}/></button></div>
          {chartData.length ? <div className="command-chart-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={62} outerRadius={88} paddingAngle={4} stroke="none">{chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[entry.name] || "#8884d8"}/>)}</Pie><Tooltip contentStyle={{ background: "var(--card)", borderColor: "var(--border)", borderRadius: 12, color: "var(--text)", fontSize: 12 }} formatter={(value: any, name: any) => [value, TYPE_LABELS[name] || name]}/></PieChart></ResponsiveContainer><div className="command-chart-center"><strong>{stats.nodes}</strong><span>ELEMENTI</span></div></div> : <div className="command-chart-empty"><Network size={24}/><span>La tua mappa prende forma con ogni nuova idea.</span></div>}
          <div className="command-legend">{chartData.slice(0,5).map(item => <span key={item.name}><i style={{ background: COLORS[item.name] || "#8884d8" }}/>{TYPE_LABELS[item.name] || item.name}</span>)}</div>
        </article>
      </section>

      {(radarData || resurfaceData) && <section className="command-discoveries">
        {radarData && <article className="command-discovery discovery-cyan"><div><TrendingUp size={17}/><span>OPPORTUNITY RADAR</span></div><h3>{radarData.title}</h3><p>{radarData.description}</p><footer>PRIMO PASSO <b>{radarData.action}</b></footer></article>}
        {resurfaceData && <article className="command-discovery discovery-violet"><div><BrainCircuit size={17}/><span>MEMORIA ATTIVA</span></div><h3>Un'intuizione da riscoprire</h3><blockquote>“{resurfaceData.item}”</blockquote><footer>{resurfaceData.question}</footer></article>}
      </section>}

      <div className="command-section-label"><div><span className="command-section-index">03</span><span>Dal pensiero all'azione</span></div><span className="command-section-hint">Il valore nasce da ciò che metti in pratica</span></div>


      <section className="overview-foldout">
        <button type="button" className="overview-foldout-trigger" aria-expanded={reviewsOpen} onClick={() => setReviewsOpen(value => !value)}>
          <span><span className="overview-foldout-icon"><BookOpen size={17}/></span><span><strong>Memoria e revisioni</strong><small>Riflessioni periodiche, ricordi e informazioni da verificare</small></span></span>
          <span className="overview-foldout-meta">{reviewsOpen ? "Nascondi" : "Apri"} <ChevronDown size={16} className={reviewsOpen ? "overview-foldout-chevron is-open" : "overview-foldout-chevron"}/></span>
        </button>
        {reviewsOpen && <div className="overview-foldout-content">
          <IntelligencePanel/>
          <WeeklyReview/>
          <MemoryReview/>
          <TemporalMemoryReview/>
        </div>}
      </section>
      <div className="command-footer"><span>PERSONAL INTELLIGENCE</span><span>Costruisci connessioni. Trasforma intuizioni in realtà.</span></div>
    </div>
  );
}
