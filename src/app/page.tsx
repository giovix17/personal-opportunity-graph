"use client";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Sidebar } from "@/components/Sidebar";
import { QuickAdd } from "@/components/QuickAdd";
import { Overview } from "@/components/Overview";
import { Capture } from "@/components/Capture";
import { Incubator } from "@/components/Incubator";
import { Opportunities } from "@/components/Opportunities";
import { Projects } from "@/components/Projects";
import { Skills } from "@/components/Skills";
import { Knowledge } from "@/components/Knowledge";
import { Chat } from "@/components/Chat";
import { Learning } from "@/components/Learning";
import { Market } from "@/components/Market";
import { Insights } from "@/components/Insights";
import { Settings } from "@/components/Settings";
import { FocusTimer } from "@/components/FocusTimer";
import { Planner } from "@/components/Planner";
import { Roadmap } from "@/components/Roadmap";
import { Thesis } from "@/components/Thesis";
import { Toaster } from "sonner";
import { Search, Plus, FileText, Rocket, Network, Menu, Sparkles, X } from "lucide-react";

const GraphView = dynamic(() => import("@/components/GraphView").then(m => m.GraphView), { ssr: false });

const TITLES: Record<string, string> = {
  overview: "Dashboard", graph: "Mappa Mentale", capture: "Aggiungi Pensieri", planner: "Agenda AI", incubator: "Brainstorming",
  opportunities: "Opportunità", projects: "I tuoi Progetti", skills: "Le tue Competenze", knowledge: "Note e Documenti", learning: "Percorsi di Apprendimento", roadmap: "Roadmap Visuale", thesis: "Tesi & Ricerca",
  market: "Analisi di Mercato", insights: "I tuoi Progressi", settings: "Impostazioni", chat: "Assistente AI",
};

export default function Home() {
  const [active, setActive] = useState("overview");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  useEffect(() => {
    if (search.length < 2) { setResults(null); return; }
    const timer = setTimeout(() => { fetch(`/api/search?q=${encodeURIComponent(search.trim())}`).then(r => r.ok ? r.json() : Promise.reject(new Error("Search failed"))).then(d => setResults(d)).catch(() => setResults({ nodes: [], projects: [], notes: [] })); }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="flex min-h-screen bg-[var(--bg)]">
      <Toaster position="top-right" richColors />
      <FocusTimer />
      <QuickAdd isOpen={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
      
      <Sidebar active={active} onChange={setActive} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <main className="flex-1 flex flex-col h-screen overflow-hidden w-full min-w-0">
        <header className="h-16 flex items-center justify-between px-4 md:px-8 border-b relative z-30" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-2 -ml-2 rounded-md hover:bg-zinc-800" style={{ color: "var(--text-muted)" }}><Menu size={20} /></button>
            <div className="min-w-0"><div className="text-[10px] uppercase tracking-[.2em] font-semibold mb-0.5" style={{ color: "var(--text-muted)" }}>Personal workspace</div><h1 className="text-[17px] md:text-lg font-semibold tracking-tight truncate max-w-[170px] md:max-w-none">{TITLES[active]}</h1></div>
          </div>
          
          <div className="flex items-center gap-2 md:gap-4">
            <div className="relative hidden md:block">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border" style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--text-muted)" }}>
                <Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca idee, progetti, note..." className="bg-transparent outline-none w-48 text-sm" style={{ color: "var(--text)" }} />
              </div>
              {results && (
                <div className="absolute top-12 right-0 w-80 rounded-lg border shadow-xl p-2 max-h-96 overflow-auto" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
                  {results.nodes?.map((n: any) => (<div key={n.id} onClick={() => {setActive('graph'); setSearch('');}} className="flex items-center gap-2 p-2 hover:bg-black/10 rounded cursor-pointer text-sm"><Network size={14} className="text-indigo-400"/> {n.label}</div>))}
                  {results.projects?.map((p: any) => (<div key={p.id} onClick={() => {setActive('projects'); setSearch('');}} className="flex items-center gap-2 p-2 hover:bg-black/10 rounded cursor-pointer text-sm"><Rocket size={14} className="text-orange-400"/> {p.name}</div>))}
                  {results.notes?.map((n: any) => (<div key={n.id} onClick={() => {setActive('knowledge'); setSearch('');}} className="flex items-center gap-2 p-2 hover:bg-black/10 rounded cursor-pointer text-sm"><FileText size={14} className="text-emerald-400"/> {n.title}</div>))}
                </div>
              )}
            </div>
            
            <button onClick={() => setQuickAddOpen(true)} className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-lg shadow-indigo-500/15 hover:-translate-y-0.5" style={{ background: "linear-gradient(135deg,var(--accent),#6366f1)" }}><Plus size={16} /> <span className="hidden md:inline">Nuova idea</span></button>
          </div>
        </header>
        
        <div className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-7xl mx-auto min-h-full animate-enter">
            {active === "overview" && <Overview />}
            {active === "graph" && <GraphView />}
            {active === "capture" && <Capture />}
            {active === "planner" && <Planner />}
            {active === "incubator" && <Incubator />}
            {active === "opportunities" && <Opportunities />}
            {active === "projects" && <Projects />}
            {active === "skills" && <Skills />}
            {active === "knowledge" && <Knowledge />}
            {active === "learning" && <Learning />}
            {active === "roadmap" && <Roadmap />}
            {active === "thesis" && <Thesis />}
            {active === "market" && <Market />}
            {active === "insights" && <Insights />}
            {active === "settings" && <Settings />}
            {active === "chat" && <Chat />}
          </div>
        </div>
      </main>
    </div>
  );
}