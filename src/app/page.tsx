"use client";
import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Sidebar } from "@/components/Sidebar";
import { QuickAdd } from "@/components/QuickAdd";
import { Overview } from "@/components/Overview";
import { CreationHub } from "@/components/CreationHub";
import { WorkHub } from "@/components/WorkHub";
import { GrowthHub } from "@/components/GrowthHub";
import { Opportunities } from "@/components/Opportunities";
import { Knowledge } from "@/components/Knowledge";
import { Chat } from "@/components/Chat";
import { Market } from "@/components/Market";
import { Insights } from "@/components/Insights";
import { Settings } from "@/components/Settings";
import { FocusTimer } from "@/components/FocusTimer";
import { Nutrition } from "@/components/Nutrition";
import { Thesis } from "@/components/Thesis";
import { MissionControl } from "@/components/MissionControl";
import { Toaster } from "sonner";
import { Search, Plus, FileText, Rocket, Network, Menu, Command, X } from "lucide-react";

const GraphView = dynamic(() => import("@/components/GraphView").then(m => m.GraphView), { ssr: false });
const TITLES: Record<string, string> = {
  overview: "Panoramica", mission: "Mission Control", graph: "Mappa personale", creation: "Cattura e idee", work: "Progetti e pianificazione", growth: "Competenze e crescita",
  opportunities: "Opportunità", nutrition: "Alimentazione", knowledge: "Note e conoscenza", thesis: "Tesi e ricerca",
  market: "Analisi di mercato", insights: "Progressi e insight", settings: "Impostazioni", chat: "Assistente AI",
};

export default function Home() {
  const [active, setActive] = useState("overview");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setMobileSearchOpen(true); window.setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault(); setMobileSearchOpen(true); window.setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (event.key === "Escape") { setSearch(""); setResults(null); setMobileSearchOpen(false); }
    };
    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, []);

  useEffect(() => {
    if (search.trim().length < 2) { setResults(null); return; }
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(search.trim())}`)
        .then(r => r.ok ? r.json() : Promise.reject(new Error("Search failed")))
        .then(d => setResults(d))
        .catch(() => setResults({ nodes: [], projects: [], notes: [] }));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const openResult = (section: string) => { setActive(section); setSearch(""); setResults(null); setMobileSearchOpen(false); };
  const hasResults = Boolean(results && (results.nodes?.length || results.projects?.length || results.notes?.length));

  return (
    <div className="app-shell">
      <Toaster position="top-right" richColors />
      <FocusTimer />
      <QuickAdd isOpen={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
      <Sidebar active={active} onChange={setActive} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="app-main">
        <header className="app-topbar">
          <div className="topbar-context">
            <button onClick={() => setSidebarOpen(true)} aria-label="Apri navigazione" className="topbar-menu"><Menu size={19}/></button>
            <div className="min-w-0">
              <div className="topbar-eyebrow">PERSONAL INTELLIGENCE SYSTEM <span>/</span> WORKSPACE</div>
              <h1 className="topbar-title">{TITLES[active]}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="topbar-search">
              <Search size={16}/>
              <input ref={searchInputRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca in tutto lo spazio…" aria-label="Cerca in tutto lo spazio"/>
              <kbd><Command size={11}/> K</kbd>
              {results && <div role="listbox" aria-label="Risultati della ricerca" className="search-results">
                {results.nodes?.map((n: any) => <button type="button" role="option" key={n.id} onClick={() => openResult("graph")} className="search-result"><Network size={14}/> <span>{n.label}</span><small>Mappa</small></button>)}
                {results.projects?.map((p: any) => <button type="button" role="option" key={p.id} onClick={() => openResult("work")} className="search-result"><Rocket size={14}/> <span>{p.name}</span><small>Progetto</small></button>)}
                {results.notes?.map((n: any) => <button type="button" role="option" key={n.id} onClick={() => openResult("knowledge")} className="search-result"><FileText size={14}/> <span>{n.title}</span><small>Nota</small></button>)}
                {!hasResults && <div className="search-empty">Nessun risultato trovato.</div>}
              </div>}
            </div>
            <button onClick={() => setQuickAddOpen(true)} className="topbar-create"><Plus size={16}/><span>Nuovo contenuto</span></button>
            <button onClick={() => setMobileSearchOpen(v => !v)} aria-label="Apri ricerca" className="topbar-mobile-search"><Search size={18}/></button>
          </div>
        </header>
        {mobileSearchOpen && <div className="mobile-search-panel">
          <div className="topbar-search mobile-search-field"><Search size={16}/><input ref={searchInputRef} autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca idee, progetti e note…" aria-label="Cerca nel tuo spazio"/><button onClick={() => {setSearch("");setResults(null);setMobileSearchOpen(false);}} aria-label="Chiudi ricerca"><X size={17}/></button></div>
          {results && <div className="mobile-search-results">{hasResults ? <>{results.nodes?.map((n: any) => <button key={n.id} onClick={() => openResult("graph")}>{n.label}<small>Mappa</small></button>)}{results.projects?.map((p: any) => <button key={p.id} onClick={() => openResult("work")}>{p.name}<small>Progetto</small></button>)}{results.notes?.map((n: any) => <button key={n.id} onClick={() => openResult("knowledge")}>{n.title}<small>Nota</small></button>)}</> : <p>Nessun risultato trovato.</p>}</div>}
        </div>}
        <div className="app-content"><div className="app-content-inner animate-enter">
          {active === "overview" && <Overview onNavigate={setActive}/>}
          {active === "mission" && <MissionControl onNavigate={setActive}/>}
          {active === "graph" && <GraphView/>}
          {active === "creation" && <CreationHub/>}
          {active === "work" && <WorkHub/>}
          {active === "growth" && <GrowthHub/>}
          {active === "opportunities" && <Opportunities/>}
          {active === "nutrition" && <Nutrition/>}
          {active === "knowledge" && <Knowledge/>}
          {active === "thesis" && <Thesis/>}
          {active === "market" && <Market/>}
          {active === "insights" && <Insights/>}
          {active === "settings" && <Settings/>}
          {active === "chat" && <Chat/>}
        </div></div>
      </main>
    </div>
  );
}
