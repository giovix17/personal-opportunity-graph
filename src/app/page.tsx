"use client";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Sidebar } from "@/components/Sidebar";
import { Overview } from "@/components/Overview";
import { FocusTimer } from "@/components/FocusTimer";
import { Toaster } from "sonner";
import { Search, Plus, Menu, Command } from "lucide-react";

function WorkspaceLoading() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[220px] items-center justify-center gap-3 rounded-2xl border text-sm" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "var(--card)" }}>
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
      Caricamento area di lavoro…
    </div>
  );
}

// Workspaces are separate chunks and are fetched only after the user opens them.
// This keeps the initial Mission Control bundle focused on the overview.
const QuickAdd = dynamic(() => import("@/components/QuickAdd").then(m => m.QuickAdd), { ssr: false });
const CommandPalette = dynamic(() => import("@/components/CommandPalette").then(m => m.CommandPalette), { ssr: false });
const GraphView = dynamic(() => import("@/components/GraphView").then(m => m.GraphView), { ssr: false, loading: WorkspaceLoading });
const CreationHub = dynamic(() => import("@/components/CreationHub").then(m => m.CreationHub), { ssr: false, loading: WorkspaceLoading });
const WorkHub = dynamic(() => import("@/components/WorkHub").then(m => m.WorkHub), { ssr: false, loading: WorkspaceLoading });
const GrowthHub = dynamic(() => import("@/components/GrowthHub").then(m => m.GrowthHub), { ssr: false, loading: WorkspaceLoading });
const Opportunities = dynamic(() => import("@/components/Opportunities").then(m => m.Opportunities), { ssr: false, loading: WorkspaceLoading });
const MissionControl = dynamic(() => import("@/components/MissionControl").then(m => m.MissionControl), { ssr: false, loading: WorkspaceLoading });
const Knowledge = dynamic(() => import("@/components/Knowledge").then(m => m.Knowledge), { ssr: false, loading: WorkspaceLoading });
const Chat = dynamic(() => import("@/components/Chat").then(m => m.Chat), { ssr: false, loading: WorkspaceLoading });
const Market = dynamic(() => import("@/components/Market").then(m => m.Market), { ssr: false, loading: WorkspaceLoading });
const Insights = dynamic(() => import("@/components/Insights").then(m => m.Insights), { ssr: false, loading: WorkspaceLoading });
const Settings = dynamic(() => import("@/components/Settings").then(m => m.Settings), { ssr: false, loading: WorkspaceLoading });
const Nutrition = dynamic(() => import("@/components/Nutrition").then(m => m.Nutrition), { ssr: false, loading: WorkspaceLoading });
const Thesis = dynamic(() => import("@/components/Thesis").then(m => m.Thesis), { ssr: false, loading: WorkspaceLoading });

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
      {quickAddOpen && <QuickAdd isOpen onClose={() => setQuickAddOpen(false)} />}
      {paletteOpen && <CommandPalette isOpen onClose={() => setPaletteOpen(false)} onNavigate={setActive} onQuickAdd={() => setQuickAddOpen(true)} />}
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
