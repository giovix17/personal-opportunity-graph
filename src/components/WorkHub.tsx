"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Projects } from "@/components/Projects";
import { Planner } from "@/components/Planner";
import { Roadmap } from "@/components/Roadmap";
import { FolderKanban, CalendarDays, Route, ListChecks, BrainCircuit } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";

const PortfolioIntelligence = dynamic(() => import("@/components/PortfolioIntelligence").then(m => m.PortfolioIntelligence), { ssr: false });
const ExecutionIntelligence = dynamic(() => import("@/components/ExecutionIntelligence").then(m => m.ExecutionIntelligence), { ssr: false });
const DecisionJournal = dynamic(() => import("@/components/DecisionJournal").then(m => m.DecisionJournal), { ssr: false });
const DailyIntelligenceBriefing = dynamic(() => import("@/components/DailyIntelligenceBriefing").then(m => m.DailyIntelligenceBriefing), { ssr: false });

const tabs = [
  { id: "projects", label: "Progetti", hint: "Risultati e iniziative", icon: FolderKanban },
  { id: "planner", label: "Agenda", hint: "Attività e priorità", icon: CalendarDays },
  { id: "roadmap", label: "Roadmap", hint: "Fasi e traguardi", icon: Route },
  { id: "intelligence", label: "Intelligence", hint: "Stato e prossime azioni", icon: BrainCircuit },
] as const;

export function WorkHub({ focusProjectId, initialTab }: { focusProjectId?: string; initialTab?: "projects" | "planner" | "roadmap" | "intelligence" }) {
  const [active, setActive] = useState<"projects" | "planner" | "roadmap" | "intelligence">(initialTab || "projects");
  useEffect(() => { if (focusProjectId) setActive("projects"); }, [focusProjectId]);
  return <div className="workspace-page animate-enter">
    <SectionHeader eyebrow="Esecuzione" title="Progetti e pianificazione" description="Trasforma gli obiettivi in lavoro concreto: organizza iniziative, attività e prossimi traguardi." icon={<ListChecks size={20}/>}/>
      <section className="hub-spotlight hub-work"><div><span className="hub-spotlight-kicker">EXECUTION OS <i/> STRATEGY TO ACTION</span><h2>Le intenzioni diventano <span>risultati misurabili.</span></h2><p>Un unico spazio per decidere cosa conta, organizzare il lavoro e trasformare i tuoi obiettivi in progressi visibili.</p></div><div className="hub-spotlight-mark"><FolderKanban size={28}/><span>01</span></div></section>
    <div className="workspace-section hub-workspace-section">
      <div className="workspace-tabs workspace-tabs-rich" role="tablist" aria-label="Aree di lavoro">
        {tabs.map(tab => { const Icon = tab.icon; const selected = active === tab.id; return <button key={tab.id} role="tab" aria-selected={selected} onClick={() => setActive(tab.id)} className="workspace-tab"><Icon size={17}/><span className="workspace-tab-copy"><span>{tab.label}</span><small>{tab.hint}</small></span></button>; })}
      </div>
      <div className="workspace-panel" role="tabpanel">{active === "projects" ? <Projects focusProjectId={focusProjectId}/> : active === "planner" ? <Planner/> : active === "roadmap" ? <Roadmap/> : <div className="space-y-5"><DailyIntelligenceBriefing onNavigate={destination => { if (destination === "decisions") document.getElementById("decision-journal")?.scrollIntoView({ behavior: "smooth", block: "start" }); else setActive("projects"); }}/><DecisionJournal/><ExecutionIntelligence onNavigate={destination => { if (destination === "intelligence") document.getElementById("decision-journal")?.scrollIntoView({ behavior: "smooth", block: "start" }); else setActive("projects"); }}/><PortfolioIntelligence onNavigate={() => setActive("projects")}/></div>}</div>
    </div>
  </div>;
}
