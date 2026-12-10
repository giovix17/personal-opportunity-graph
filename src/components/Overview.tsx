"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowRight, ArrowUpRight, BrainCircuit, BookOpen, CheckCircle2, ChevronDown,
  FolderKanban, GraduationCap, Lightbulb, Link2, Network, Plus,
  RefreshCw, SlidersHorizontal, Sparkles, Target, TrendingUp, MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import { DeferredMount } from "@/components/DeferredMount";

const ProfileCompositionChart = dynamic(
  () => import("@/components/ProfileCompositionChart").then(module => module.ProfileCompositionChart),
  { ssr: false, loading: () => <div className="h-44 rounded-xl animate-pulse" style={{ background: "var(--surface-soft)" }} /> },
);

const LifeCommandCenter = dynamic(() => import("@/components/LifeCommandCenter").then(module => module.LifeCommandCenter), { ssr: false });
const ExecutionCockpit = dynamic(() => import("@/components/ExecutionCockpit").then(module => module.ExecutionCockpit), { ssr: false });
const AdaptiveFocusPlanner = dynamic(() => import("@/components/AdaptiveFocusPlanner").then(module => module.AdaptiveFocusPlanner), { ssr: false });
const DecisionSimulator = dynamic(() => import("@/components/DecisionSimulator").then(module => module.DecisionSimulator), { ssr: false });
const EvolutionTracker = dynamic(() => import("@/components/EvolutionTracker").then(module => module.EvolutionTracker), { ssr: false });
const PersonalPatternEngine = dynamic(() => import("@/components/PersonalPatternEngine").then(module => module.PersonalPatternEngine), { ssr: false });
const ProjectHealthIntelligence = dynamic(() => import("@/components/ProjectHealthIntelligence").then(module => module.ProjectHealthIntelligence), { ssr: false });
const KnowledgeQualityExplorer = dynamic(() => import("@/components/KnowledgeQualityExplorer").then(module => module.KnowledgeQualityExplorer), { ssr: false });
const IntelligencePanel = dynamic(() => import("@/components/IntelligencePanel").then(module => module.IntelligencePanel), { ssr: false });
const WeeklyReview = dynamic(() => import("@/components/WeeklyReview").then(module => module.WeeklyReview), { ssr: false });
const MemoryReview = dynamic(() => import("@/components/MemoryReview").then(module => module.MemoryReview), { ssr: false });
const MemoryIntegrityPanel = dynamic(() => import("@/components/MemoryIntegrityPanel").then(module => module.MemoryIntegrityPanel), { ssr: false });
const ProfileReadiness = dynamic(() => import("@/components/ProfileReadiness").then(module => module.ProfileReadiness), { ssr: false });
const PersonalDigitalTwin = dynamic(() => import("@/components/PersonalDigitalTwin").then(module => module.PersonalDigitalTwin), { ssr: false });

type DashboardStats = { nodes: number; edges: number; opportunities: number };

export function Overview({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [chartData, setChartData] = useState<Array<{ name: string; value: number }>>([]);
  const [briefing, setBriefing] = useState("");
  const [briefingError, setBriefingError] = useState("");
  const [loading, setLoading] = useState(true);
  const [insightsBusy, setInsightsBusy] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [resurfaceData, setResurfaceData] = useState<any>(null);
  const [radarData, setRadarData] = useState<any>(null);
  const [dateLabel, setDateLabel] = useState("");

  useEffect(() => {
    setDateLabel(new Intl.DateTimeFormat("it-IT", {
      weekday: "long", day: "numeric", month: "long",
    }).format(new Date()));

    let cancelled = false;
    fetch("/api/dashboard/summary", { cache: "no-store" })
      .then(async response => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof body.error === "string" ? body.error : "Riepilogo non disponibile.");
        }
        return body;
      })
      .then(summary => {
        if (cancelled) return;
        const values = summary?.stats;
        if (
          !values ||
          ![values.nodes, values.edges, values.opportunities].every(value => Number.isSafeInteger(value) && value >= 0) ||
          !Array.isArray(summary.nodeTypes)
        ) {
          throw new Error("Il riepilogo ricevuto non è valido.");
        }
        setStats({
          nodes: values.nodes,
          edges: values.edges,
          opportunities: values.opportunities,
        });
        setChartData(summary.nodeTypes
          .filter((item: unknown): item is { type: string; count: number } =>
            !!item && typeof item === "object" &&
            typeof (item as { type?: unknown }).type === "string" &&
            Number.isSafeInteger((item as { count?: unknown }).count) &&
            (item as { count: number }).count >= 0
          )
          .map((item: { type: string; count: number }) => ({ name: item.type, value: item.count }))
        );
      })
      .catch(error => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : "La panoramica non è riuscita a caricare i dati.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  const generateInsights = async () => {
    if (insightsBusy) return;
    setInsightsBusy(true);
    setBriefingError("");
    const request = async (url: string, init?: RequestInit) => {
      const response = await fetch(url, init);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || `Servizio non disponibile (${response.status}).`);
      return body;
    };
    const [briefingResult, resurfaceResult, radarResult] = await Promise.allSettled([
      request("/api/briefing", { method: "POST" }),
      request("/api/resurface"),
      request("/api/radar"),
    ]);
    let successes = 0;
    if (briefingResult.status === "fulfilled") {
      setBriefing(typeof briefingResult.value.briefing === "string" ? briefingResult.value.briefing : "");
      successes++;
    } else {
      setBriefingError(briefingResult.reason instanceof Error ? briefingResult.reason.message : "Il briefing AI non è disponibile.");
    }
    if (resurfaceResult.status === "fulfilled") {
      setResurfaceData(resurfaceResult.value.resurface || null);
      successes++;
    }
    if (radarResult.status === "fulfilled") {
      setRadarData(radarResult.value.radar || null);
      successes++;
    }
    setHasGenerated(true);
    if (successes > 0) toast.success("Analisi aggiornata: disponibili " + successes + " risultati su 3.");
    else toast.error("Nessuna analisi disponibile. Controlla i provider AI nelle Impostazioni.");
    setInsightsBusy(false);
  };

  if (loading) {
    return (
      <div className="home-dashboard space-y-4" aria-label="Caricamento panoramica">
        <div className="h-36 rounded-2xl animate-pulse" style={{ background: "var(--surface-soft)" }} />
        <div className="grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map(item => <div key={item} className="h-24 rounded-xl animate-pulse" style={{ background: "var(--surface-soft)" }} />)}
        </div>
        <div className="h-52 rounded-2xl animate-pulse" style={{ background: "var(--surface-soft)" }} />
      </div>
    );
  }

  const destinations = [
    { id: "work", title: "Progetti", detail: "Obiettivi e attività", icon: FolderKanban },
    { id: "knowledge", title: "Conoscenza", detail: "Note e idee collegate", icon: BookOpen },
    { id: "growth", title: "Competenze", detail: "Apprendimento e crescita", icon: GraduationCap },
    { id: "opportunities", title: "Opportunità", detail: "Possibilità da valutare", icon: Lightbulb },
  ];

  return (
    <div className="home-dashboard animate-enter">
      <section className="home-welcome">
        <div className="home-welcome-copy">
          <div className="home-eyebrow"><span className="home-live-dot" /> IL TUO SPAZIO PERSONALE <span>·</span> {dateLabel}</div>
          <h2>Cosa conta oggi?<br /><span>Partiamo da qui.</span></h2>
          <p>Un assistente per mettere ordine tra vita personale, studio, lavoro, idee e decisioni. Un passo alla volta, senza perdere di vista ciò che conta.</p>
        </div>
        <div className="home-welcome-actions">
          <button type="button" onClick={() => onNavigate("creation")} className="home-primary-action"><Plus size={16} /> Cattura un’idea</button>
          <button type="button" onClick={() => onNavigate("chat")} className="home-secondary-action"><MessageSquare size={16} /> Parla con l’assistente</button>
          <button type="button" onClick={() => onNavigate("graph")} className="home-secondary-action"><Network size={16} /> Mappa personale</button>
        </div>
        <div className="home-welcome-mark" aria-hidden="true"><BrainCircuit size={48} strokeWidth={1.2} /></div>
      </section>

      <DeferredMount placeholderHeight={760} rootMargin="240px"><LifeCommandCenter onNavigate={onNavigate}/></DeferredMount>

      <section className="home-overview-stats" aria-label="Riepilogo del workspace">
        <button type="button" onClick={() => onNavigate("graph")} className="home-stat">
          <span className="home-stat-icon"><Network size={16} /></span>
          <span className="home-stat-copy"><strong>{(stats ? stats.nodes.toLocaleString("it-IT") : "—")}</strong><small>Elementi nel profilo</small></span>
          <ArrowUpRight size={15} className="home-stat-arrow" />
        </button>
        <button type="button" onClick={() => onNavigate("graph")} className="home-stat">
          <span className="home-stat-icon"><Link2 size={16} /></span>
          <span className="home-stat-copy"><strong>{(stats ? stats.edges.toLocaleString("it-IT") : "—")}</strong><small>Connessioni</small></span>
          <ArrowUpRight size={15} className="home-stat-arrow" />
        </button>
        <button type="button" onClick={() => onNavigate("opportunities")} className="home-stat">
          <span className="home-stat-icon"><Lightbulb size={16} /></span>
          <span className="home-stat-copy"><strong>{(stats ? stats.opportunities.toLocaleString("it-IT") : "—")}</strong><small>Opportunità</small></span>
          <ArrowUpRight size={15} className="home-stat-arrow" />
        </button>
      </section>

      <section className="home-section">
        <div className="home-section-heading">
          <div><span className="home-section-kicker">01 / OPERATIVITÀ</span><h3>Il prossimo passo</h3></div>
          <span className="home-section-note">Concentrati su una cosa alla volta</span>
        </div>
        <div className="home-primary-panel">
          <DeferredMount placeholderHeight={150} rootMargin="180px">
            <ExecutionCockpit onNavigate={onNavigate}/>
          </DeferredMount>
        </div>
      </section>

      <section className="home-section">
        <div className="home-section-heading">
          <div><span className="home-section-kicker">02 / WORKSPACE</span><h3>Le tue aree di lavoro</h3></div>
          <span className="home-section-note">Apri direttamente ciò che ti serve</span>
        </div>
        <div className="home-destinations">
          {destinations.map(({ id, title, detail, icon: Icon }) => (
            <button type="button" key={id} onClick={() => onNavigate(id)} className="home-destination">
              <span className="home-destination-icon"><Icon size={18} /></span>
              <span className="home-destination-copy"><strong>{title}</strong><small>{detail}</small></span>
              <ArrowRight size={16} className="home-destination-arrow" />
            </button>
          ))}
        </div>
      </section>

      <section className="home-advanced">
        <button type="button" className="home-advanced-toggle" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen(value => !value)}>
          <span className="home-advanced-icon"><SlidersHorizontal size={17} /></span>
          <span className="home-advanced-copy"><strong>Strumenti e analisi avanzate</strong><small>Simulazioni, diagnostica, memoria e monitoraggio del profilo</small></span>
          <span className="home-advanced-count">13 strumenti</span>
          <ChevronDown size={17} className={advancedOpen ? "is-open" : ""} />
        </button>
        {advancedOpen && (
          <div className="home-advanced-content">
            <div className="home-advanced-intro"><Target size={16} /><p>Questi strumenti sono disponibili quando ti servono. La panoramica resta volutamente essenziale.</p></div>
            <section className="home-section home-insights-section">
                    <div className="home-section-heading">
                      <div><span className="home-section-kicker">03 / INTELLIGENCE</span><h3>Una lettura del tuo momento</h3></div>
                      <button type="button" onClick={generateInsights} disabled={insightsBusy} className="home-refresh-button">
                        <RefreshCw size={14} className={insightsBusy ? "animate-spin" : ""} />
                        {insightsBusy ? "Analisi…" : hasGenerated ? "Aggiorna" : "Genera briefing"}
                      </button>
                    </div>
                    <div className="home-insights-card">
                      <div className="home-insights-icon"><Sparkles size={18} /></div>
                      <div className="home-insights-copy">
                        {briefing ? <p>{briefing}</p> : briefingError ? <><strong>Briefing temporaneamente non disponibile</strong><p>{briefingError}</p><button type="button" onClick={() => onNavigate("settings")}>Controlla i provider AI <ArrowUpRight size={13} /></button></> : <><strong>Trasforma i tuoi dati in una direzione concreta.</strong><p>Genera un breve riepilogo basato su progetti, attività, competenze e note.</p></>}
                      </div>
                      {hasGenerated && !briefingError && <span className="home-insights-status"><CheckCircle2 size={13} /> Aggiornato</span>}
                    </div>
                    {(radarData || resurfaceData) && (
                      <div className="home-discoveries">
                        {radarData && <article><span><TrendingUp size={14} /> OPPORTUNITÀ</span><strong>{radarData.title}</strong><p>{radarData.description}</p><small>Primo passo: {radarData.action}</small></article>}
                        {resurfaceData && <article><span><BrainCircuit size={14} /> DALLA TUA MEMORIA</span><strong>Un’idea da riprendere</strong><p>{resurfaceData.item}</p><small>{resurfaceData.question}</small></article>}
                      </div>
                    )}
                  </section>
            <DeferredMount placeholderHeight={130}><ProfileReadiness /></DeferredMount>
            <div className="home-tool-grid">
              <div><span className="home-tool-label">PIANIFICAZIONE</span><DeferredMount placeholderHeight={300}><AdaptiveFocusPlanner onNavigate={onNavigate} /></DeferredMount></div>
              <div><span className="home-tool-label">DECISIONI</span><DeferredMount placeholderHeight={300}><DecisionSimulator /></DeferredMount></div>
              <div><span className="home-tool-label">PROGETTI</span><DeferredMount placeholderHeight={300}><ProjectHealthIntelligence onNavigate={onNavigate} /></DeferredMount></div>
              <div><span className="home-tool-label">PROFILO PERSONALE</span><DeferredMount placeholderHeight={300}><PersonalDigitalTwin /></DeferredMount></div>
              <div><span className="home-tool-label">COMPOSIZIONE</span><div className="home-tool-card">{chartData.length ? <ProfileCompositionChart data={chartData} total={stats?.nodes ?? 0} /> : <p className="home-muted">La composizione apparirà quando saranno disponibili elementi nel profilo.</p>}</div></div>
              <div><span className="home-tool-label">EVOLUZIONE</span><DeferredMount placeholderHeight={260}><EvolutionTracker /></DeferredMount></div>
              <div><span className="home-tool-label">PATTERN PERSONALI</span><DeferredMount placeholderHeight={300}><PersonalPatternEngine /></DeferredMount></div>
              <div><span className="home-tool-label">QUALITÀ DELLA CONOSCENZA</span><DeferredMount placeholderHeight={300}><KnowledgeQualityExplorer /></DeferredMount></div>
              <div><span className="home-tool-label">INTELLIGENCE</span><DeferredMount placeholderHeight={220}><IntelligencePanel /></DeferredMount></div>
              <div><span className="home-tool-label">REVISIONE SETTIMANALE</span><DeferredMount placeholderHeight={220}><WeeklyReview /></DeferredMount></div>
              <div><span className="home-tool-label">INTEGRITÀ DELLA MEMORIA</span><DeferredMount placeholderHeight={260}><MemoryIntegrityPanel/></DeferredMount></div>
              <div><span className="home-tool-label">MEMORIA DA RIVEDERE</span><DeferredMount placeholderHeight={220}><MemoryReview/></DeferredMount></div>
            </div>
          </div>
        )}
      </section>

      <footer className="home-footer"><span>PERSONAL INTELLIGENCE</span><span>Un sistema chiaro per pensare, scegliere e realizzare.</span></footer>
    </div>
  );
}

