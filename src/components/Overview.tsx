"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, BrainCircuit, Compass, Lightbulb, Link2, Network, Sparkles, Target, TrendingUp, Zap, Plus, FolderKanban, BookOpen, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { DeferredMount } from "@/components/DeferredMount";

const ProfileCompositionChart = dynamic(
  () => import("@/components/ProfileCompositionChart").then(module => module.ProfileCompositionChart),
  { ssr: false, loading: () => <div className="command-chart-wrap animate-pulse" aria-label="Caricamento composizione del profilo" style={{ background: "var(--surface-soft)" }} /> },
);

const ExecutionCockpit = dynamic(() => import("@/components/ExecutionCockpit").then(module => module.ExecutionCockpit), { ssr: false });
const AdaptiveFocusPlanner = dynamic(() => import("@/components/AdaptiveFocusPlanner").then(module => module.AdaptiveFocusPlanner), { ssr: false });
const DecisionSimulator = dynamic(() => import("@/components/DecisionSimulator").then(module => module.DecisionSimulator), { ssr: false });
const EvolutionTracker = dynamic(() => import("@/components/EvolutionTracker").then(module => module.EvolutionTracker), { ssr: false });
const PersonalPatternEngine = dynamic(() => import("@/components/PersonalPatternEngine").then(module => module.PersonalPatternEngine), { ssr: false });
const ProjectHealthIntelligence = dynamic(() => import("@/components/ProjectHealthIntelligence").then(module => module.ProjectHealthIntelligence), { ssr: false });
const KnowledgeQualityExplorer = dynamic(() => import("@/components/KnowledgeQualityExplorer").then(module => module.KnowledgeQualityExplorer), { ssr: false });
const GraphConnectivityExplorer = dynamic(() => import("@/components/GraphConnectivityExplorer").then(module => module.GraphConnectivityExplorer), { ssr: false });
const IntelligencePanel = dynamic(() => import("@/components/IntelligencePanel").then(module => module.IntelligencePanel), { ssr: false });
const WeeklyReview = dynamic(() => import("@/components/WeeklyReview").then(module => module.WeeklyReview), { ssr: false });
const MemoryReview = dynamic(() => import("@/components/MemoryReview").then(module => module.MemoryReview), { ssr: false });
const MemoryIntegrityPanel = dynamic(() => import("@/components/MemoryIntegrityPanel").then(module => module.MemoryIntegrityPanel), { ssr: false });
const ProfileReadiness = dynamic(() => import("@/components/ProfileReadiness").then(module => module.ProfileReadiness), { ssr: false });
const PersonalDigitalTwin = dynamic(() => import("@/components/PersonalDigitalTwin").then(module => module.PersonalDigitalTwin), { ssr: false });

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

  useEffect(() => {
    setDateLabel(new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()));
    let cancelled = false;
    Promise.allSettled([
      fetch("/api/graph", { cache: "no-store" }).then(async r => r.ok ? r.json() : {}),
      fetch("/api/opportunities", { cache: "no-store" }).then(async r => r.ok ? r.json() : {}),
    ]).then(([graphResult, opportunitiesResult]) => {
      if (cancelled) return;
      const graphData = graphResult.status === "fulfilled" ? graphResult.value : {};
      const oppData = opportunitiesResult.status === "fulfilled" ? opportunitiesResult.value : {};
      if (graphResult.status === "rejected" || opportunitiesResult.status === "rejected") {
        toast.error("Alcuni dati della panoramica non sono disponibili. Riprova più tardi.");
      }
      const nodes = Array.isArray(graphData.nodes) ? graphData.nodes : [];
      const edges = Array.isArray(graphData.edges) ? graphData.edges : [];
      const opportunities = Array.isArray(oppData.items) ? oppData.items : [];
      setStats({ nodes: nodes.length, edges: edges.length, opportunities: opportunities.length });
      const counts = nodes.reduce((acc: Record<string, number>, node: any) => { acc[node.type] = (acc[node.type] || 0) + 1; return acc; }, {});
      setChartData(Object.entries(counts).map(([name, value]) => ({ name, value })));
    }).finally(() => { if (!cancelled) setLoading(false); });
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

      <div className="command-section-label"><div><span className="command-section-index">01</span><span>Il tuo ecosistema</span></div><span className="command-section-hint">Una visione d'insieme, aggiornata in tempo reale</span></div>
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

      <div className="command-section-label"><div><span className="command-section-index">02</span><span>Il tuo prossimo passo</span></div><span className="command-section-hint">Una direzione concreta per trasformare le idee in azione</span></div>
      <DeferredMount placeholderHeight={145} rootMargin="220px">
        <ExecutionCockpit onNavigate={onNavigate}/>
      </DeferredMount>

      <DeferredMount placeholderHeight={150} rootMargin="180px">
        <ProfileReadiness />
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">02A</span><span>Focus adattivo</span></div><span className="command-section-hint">Costruisci una sessione concreta in base al tempo che hai</span></div>
      <DeferredMount placeholderHeight={460} rootMargin="180px">
        <AdaptiveFocusPlanner onNavigate={onNavigate}/>
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">02A</span><span>Simulatore decisionale</span></div><span className="command-section-hint">Confronta alternative e rendi espliciti i tuoi criteri</span></div>
      <DeferredMount placeholderHeight={560} rootMargin="180px">
        <DecisionSimulator />
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">02B</span><span>Salute del portafoglio</span></div><span className="command-section-hint">Progetti da riattivare, avviare o portare a chiusura</span></div>
      <DeferredMount placeholderHeight={520} rootMargin="180px">
        <ProjectHealthIntelligence onNavigate={onNavigate}/>
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">02C</span><span>Il tuo modello personale</span></div><span className="command-section-hint">Conoscenze, competenze e progetti in un unico profilo verificabile</span></div>
      <DeferredMount placeholderHeight={420} rootMargin="180px">
        <PersonalDigitalTwin />
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">03</span><span>Intelligenza e direzione</span></div><span className="command-section-hint">Dai dati a decisioni migliori</span></div>
      <section className="command-intelligence-grid">
        <article className="command-briefing">
          <div className="command-card-top"><div className="command-card-title"><span className="command-card-icon"><BrainCircuit size={17}/></span><div><h3>Il tuo briefing</h3><p>Una lettura strategica del tuo momento</p></div></div><span className={`command-status ${hasGenerated ? "is-ready" : ""}`}><i/>{hasGenerated ? "AGGIORNATO" : "IN ATTESA"}</span></div>
          <div className="command-briefing-body">{briefing ? <p>{briefing}</p> : <div className="command-briefing-empty"><div className="command-empty-orb"><Sparkles size={21}/></div><div><strong>La prossima intuizione potrebbe essere già nei tuoi dati.</strong><p>Analizza progetti, idee e competenze per individuare connessioni e nuove direzioni.</p></div></div>}</div>
          <button onClick={generateInsights} disabled={insightsBusy} className="command-ai-action"><span className="command-ai-action-icon"><Sparkles size={15}/></span>{insightsBusy ? "Sto collegando i segnali…" : hasGenerated ? "Aggiorna la mia analisi" : "Analizza il mio potenziale"}<ArrowUpRight size={15}/></button>
        </article>
        <article className="command-profile">
          <div className="command-card-top"><div className="command-card-title"><span className="command-card-icon profile-icon"><Compass size={17}/></span><div><h3>La tua composizione</h3><p>Come si distribuisce il tuo profilo</p></div></div><button onClick={() => onNavigate("graph")} className="command-icon-link" aria-label="Apri mappa"><ArrowUpRight size={16}/></button></div>
          {chartData.length ? <ProfileCompositionChart data={chartData} total={stats.nodes}/> : <div className="command-chart-empty"><Network size={24}/><span>La tua mappa prende forma con ogni nuova idea.</span></div>}
        </article>
      </section>

      {(radarData || resurfaceData) && <section className="command-discoveries">
        {radarData && <article className="command-discovery discovery-cyan"><div><TrendingUp size={17}/><span>OPPORTUNITY RADAR</span></div><h3>{radarData.title}</h3><p>{radarData.description}</p><footer>PRIMO PASSO <b>{radarData.action}</b></footer></article>}
        {resurfaceData && <article className="command-discovery discovery-violet"><div><BrainCircuit size={17}/><span>MEMORIA ATTIVA</span></div><h3>Un'intuizione da riscoprire</h3><blockquote>“{resurfaceData.item}”</blockquote><footer>{resurfaceData.question}</footer></article>}
      </section>}

      <div className="command-section-label"><div><span className="command-section-index">04</span><span>Dal pensiero all'azione</span></div><span className="command-section-hint">Il valore nasce da ciò che metti in pratica</span></div>
      <section className="command-launchpad">
        {[
          { id: "work", icon: FolderKanban, title: "Realizza", text: "Porta avanti i tuoi progetti", color: "violet" },
          { id: "growth", icon: GraduationCap, title: "Evolvi", text: "Sviluppa competenze strategiche", color: "green" },
          { id: "knowledge", icon: BookOpen, title: "Connetti", text: "Costruisci la tua base di conoscenza", color: "blue" },
          { id: "opportunities", icon: Lightbulb, title: "Scopri", text: "Individua nuove opportunità", color: "amber" },
        ].map(item => { const Icon = item.icon; return <button key={item.id} onClick={() => onNavigate(item.id)} className="command-launch-item"><span className={`command-launch-icon ${item.color}`}><Icon size={18}/></span><span><strong>{item.title}</strong><small>{item.text}</small></span><ArrowUpRight size={15} className="command-launch-arrow"/></button>; })}
      </section>

      <div className="command-section-label"><div><span className="command-section-index">05</span><span>La tua evoluzione</span></div><span className="command-section-hint">Misura i cambiamenti reali e registra i tuoi progressi</span></div>
      <DeferredMount placeholderHeight={300}>
        <EvolutionTracker />
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">05A</span><span>I tuoi pattern personali</span></div><span className="command-section-hint">Segnali osservabili da attività, decisioni e memoria</span></div>
      <DeferredMount placeholderHeight={420}>
        <PersonalPatternEngine />
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">05B</span><span>Qualità della conoscenza</span></div><span className="command-section-hint">Verifica fonti, lacune, contraddizioni e competenze</span></div>
      <DeferredMount placeholderHeight={560}>
        <KnowledgeQualityExplorer />
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">05C</span><span>Architettura del grafo</span></div><span className="command-section-hint">Individua nodi isolati, gruppi separati e connessioni da verificare</span></div>
      <DeferredMount placeholderHeight={520}>
        <GraphConnectivityExplorer />
      </DeferredMount>

      <div className="command-section-label"><div><span className="command-section-index">06</span><span>Il tuo ritmo</span></div><span className="command-section-hint">Riflessione, memoria e miglioramento continuo</span></div>
      <DeferredMount placeholderHeight={220}>
        <IntelligencePanel/>
      </DeferredMount>
      <DeferredMount placeholderHeight={220}>
        <WeeklyReview/>
      </DeferredMount>
      <DeferredMount placeholderHeight={320}>
        <MemoryIntegrityPanel/>
      </DeferredMount>
      <DeferredMount placeholderHeight={220}>
        <MemoryReview/>
      </DeferredMount>
      <div className="command-footer"><span>PERSONAL INTELLIGENCE</span><span>Costruisci connessioni. Trasforma intuizioni in realtà.</span></div>
    </div>
  );
}
