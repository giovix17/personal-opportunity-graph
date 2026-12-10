"use client";
import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { Sidebar } from "@/components/Sidebar";
import { Overview } from "@/components/Overview";
import { FocusTimer } from "@/components/FocusTimer";
import { Toaster } from "sonner";
import { Search, Plus, Menu, Command } from "lucide-react";

function WorkspaceLoading() {
  return (
    <div role="status" aria-live="polite" className="workspace-loading">
      <span className="workspace-loading-spinner" aria-hidden="true" />
      <span>Caricamento area di lavoro…</span>
    </div>
  );
}

// Ogni area è un chunk separato: il workspace iniziale resta leggero.
const QuickAdd = dynamic(() => import("@/components/QuickAdd").then(m => m.QuickAdd), { ssr: false });
const CommandPalette = dynamic(() => import("@/components/CommandPalette").then(m => m.CommandPalette), { ssr: false });
const GraphView = dynamic(() => import("@/components/GraphView").then(m => m.GraphView), { ssr: false, loading: WorkspaceLoading });
const CreationHub = dynamic(() => import("@/components/CreationHub").then(m => m.CreationHub), { ssr: false, loading: WorkspaceLoading });
const WorkHub = dynamic(() => import("@/components/WorkHub").then(m => m.WorkHub), { ssr: false, loading: WorkspaceLoading });
const GrowthHub = dynamic(() => import("@/components/GrowthHub").then(m => m.GrowthHub), { ssr: false, loading: WorkspaceLoading });
const Opportunities = dynamic(() => import("@/components/Opportunities").then(m => m.Opportunities), { ssr: false, loading: WorkspaceLoading });
const Knowledge = dynamic(() => import("@/components/Knowledge").then(m => m.Knowledge), { ssr: false, loading: WorkspaceLoading });
const Chat = dynamic(() => import("@/components/Chat").then(m => m.Chat), { ssr: false, loading: WorkspaceLoading });
const Market = dynamic(() => import("@/components/Market").then(m => m.Market), { ssr: false, loading: WorkspaceLoading });
const Insights = dynamic(() => import("@/components/Insights").then(m => m.Insights), { ssr: false, loading: WorkspaceLoading });
const Settings = dynamic(() => import("@/components/Settings").then(m => m.Settings), { ssr: false, loading: WorkspaceLoading });
const Nutrition = dynamic(() => import("@/components/Nutrition").then(m => m.Nutrition), { ssr: false, loading: WorkspaceLoading });
const Thesis = dynamic(() => import("@/components/Thesis").then(m => m.Thesis), { ssr: false, loading: WorkspaceLoading });

const TITLES: Record<string, string> = {
  overview: "Oggi · Centro di comando", decisions: "Diario decisionale", graph: "Mappa personale", creation: "Idee e cattura", work: "Progetti e attività", growth: "Competenze e crescita",
  opportunities: "Opportunità", nutrition: "Diario alimentare", knowledge: "Note e conoscenza", thesis: "Tesi e ricerca",
  market: "Analisi di mercato", insights: "Progressi e insight", settings: "Impostazioni", chat: "Assistente AI",
};

export default function Home() {
  const [active, setActive] = useState("overview");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState<{ id: string; kind: "node" | "project" | "note" } | null>(null);

  const navigate = useCallback((id: string, focus?: { id: string; kind: "node" | "project" | "note" }) => {
    if (!Object.prototype.hasOwnProperty.call(TITLES, id)) return;
    setActive(id);
    setFocusTarget(focus ?? null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (id === "overview") url.searchParams.delete("workspace");
      else url.searchParams.set("workspace", id);
      if (focus) { url.searchParams.set("focusId", focus.id); url.searchParams.set("focusKind", focus.kind); }
      else { url.searchParams.delete("focusId"); url.searchParams.delete("focusKind"); }
      window.history.pushState({ workspace: id, focus }, "", url);
    }
    setSidebarOpen(false);
  }, []);

  useEffect(() => {
    const readLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const current = params.get("workspace");
      setActive(current && Object.prototype.hasOwnProperty.call(TITLES, current) ? current : "overview");
      const focusId = params.get("focusId");
      const focusKind = params.get("focusKind");
      setFocusTarget(
        focusId && (focusKind === "node" || focusKind === "project" || focusKind === "note")
          ? { id: focusId, kind: focusKind }
          : null
      );
    };
    readLocation();
    const handlePopState = () => readLocation();
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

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
      <a className="skip-link" href="#main-content">Salta al contenuto</a>
      <Toaster position="top-right" richColors closeButton toastOptions={{ duration: 3800 }} />
      <FocusTimer />
      {quickAddOpen && <QuickAdd isOpen onClose={() => setQuickAddOpen(false)} />}
      {paletteOpen && <CommandPalette isOpen onClose={() => setPaletteOpen(false)} onNavigate={navigate} onQuickAdd={() => setQuickAddOpen(true)} />}
      <Sidebar active={active} onChange={navigate} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main id="main-content" className="app-main">
        <header className="app-topbar">
          <div className="topbar-context">
            <button type="button" onClick={() => setSidebarOpen(true)} aria-label="Apri navigazione" className="topbar-menu"><Menu size={18}/></button>
            <div className="min-w-0">
              <div className="topbar-eyebrow">PERSONAL INTELLIGENCE <span>/</span> WORKSPACE</div>
              <h1 className="topbar-title">{TITLES[active]}</h1>
            </div>
          </div>

          <div className="topbar-actions">
            <button type="button" onClick={() => setPaletteOpen(true)} className="topbar-search text-left" aria-label="Cerca o naviga (Ctrl K)">
              <Search size={16}/><span className="flex-1 text-sm">Cerca in tutto lo spazio…</span><kbd><Command size={11}/> K</kbd>
            </button>
            <button type="button" onClick={() => setQuickAddOpen(true)} className="topbar-create" title="Cattura rapida (Ctrl Shift N)"><Plus size={16}/><span>Nuovo</span></button>
            <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Apri ricerca" className="topbar-mobile-search"><Search size={18}/></button>
          </div>
        </header>

        <div className="app-content"><div className="app-content-inner animate-enter">
          {active === "overview" && <Overview onNavigate={navigate}/>}
          {active === "graph" && <GraphView focusNodeId={focusTarget?.kind === "node" ? focusTarget.id : undefined}/> }
          {active === "creation" && <CreationHub/>}
          {active === "work" && <WorkHub focusProjectId={focusTarget?.kind === "project" ? focusTarget.id : undefined}/> }
          {active === "decisions" && <WorkHub initialTab="intelligence"/>}
          {active === "growth" && <GrowthHub/>}
          {active === "opportunities" && <Opportunities/>}
          {active === "nutrition" && <Nutrition/>}
          {active === "knowledge" && <Knowledge focusNoteId={focusTarget?.kind === "note" ? focusTarget.id : undefined} onClearFocus={() => navigate("knowledge")}/> }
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
