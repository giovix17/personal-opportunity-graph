"use client";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Sidebar } from "@/components/Sidebar";
import { QuickAdd } from "@/components/QuickAdd";
import { CommandPalette } from "@/components/CommandPalette";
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
import { Search, Plus, Menu, Command } from "lucide-react";

const GraphView = dynamic(() => import("@/components/GraphView").then(m => m.GraphView), { ssr: false });
const TITLES: Record<string, string> = {
  overview: "Panoramica", mission: "Mission Control", graph: "Mappa personale", creation: "Cattura e idee", work: "Progetti e pianificazione", growth: "Competenze e crescita",
  opportunities: "Opportunità", nutrition: "Alimentazione", knowledge: "Note e conoscenza", thesis: "Tesi e ricerca",
  market: "Analisi di mercato", insights: "Progressi e insight", settings: "Impostazioni", chat: "Assistente AI",
};

export default function Home() {
  const [active, setActive] = useState("overview");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);


  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setPaletteOpen(true);
      } else if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault(); setPaletteOpen(true);
      } else if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "n") {
        event.preventDefault(); setQuickAddOpen(true);
      }
    };
    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, []);

  return (
    <div className="app-shell">
      <Toaster position="top-right" richColors />
      <FocusTimer />
      <QuickAdd isOpen={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={setActive} onQuickAdd={() => setQuickAddOpen(true)} />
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
            <button type="button" onClick={() => setPaletteOpen(true)} className="topbar-search text-left" aria-label="Apri ricerca e navigazione">
              <Search size={16}/><span className="flex-1 text-sm" style={{ color: "var(--text-muted)" }}>Cerca o vai a…</span><kbd><Command size={11}/> K</kbd>
            </button>
            <button onClick={() => setQuickAddOpen(true)} className="topbar-create"><Plus size={16}/><span>Nuovo contenuto</span></button>
            <button onClick={() => setPaletteOpen(true)} aria-label="Apri ricerca" className="topbar-mobile-search"><Search size={18}/></button>
          </div>
        </header>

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
