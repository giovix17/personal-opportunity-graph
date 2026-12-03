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
import { Toaster } from "sonner";
import { Search, Plus, FileText, Rocket, Network, Menu } from "lucide-react";

const GraphView = dynamic(() => import("@/components/GraphView").then(m => m.GraphView), { ssr: false });

const TITLES: Record<string, string> = {
  overview: "Panoramica", graph: "Mappa personale", creation: "Cattura e idee", work: "Progetti e pianificazione", growth: "Competenze e crescita",
  opportunities: "Opportunità", nutrition: "Alimentazione", knowledge: "Note e documenti", thesis: "Tesi e ricerca",
  market: "Analisi di Mercato", insights: "I tuoi Progressi", settings: "Impostazioni", chat: "Assistente AI",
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
        <header className="app-topbar h-16 flex items-center justify-between px-4 md:px-8 border-b relative z-30" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} aria-label="Apri navigazione" className="md:hidden p-2 -ml-2 rounded-xl hover:bg-white/5 focus-visible:outline-offset-2" style={{ color: "var(--text-muted)" }}><Menu size={20} /></button>
            <div className="min-w-0"><div className="text-[10px] uppercase tracking-[.2em] font-semibold mb-0.5" style={{ color: "var(--text-muted)" }}>Personal workspace</div><h1 className="text-[17px] md:text-lg font-semibold tracking-tight truncate max-w-[170px] md:max-w-none">{TITLES[active]}</h1></div>
          </div>
          
          <div className="flex items-center gap-2 md:gap-4">
            <div className="relative hidden md:block">
              <div className="search-field flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm border" style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--text-muted)" }}>
                <Search size={16} /><input ref={searchInputRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca idee, progetti, note..." className="bg-transparent outline-none w-48 text-sm" style={{ color: "var(--text)" }} />
              </div>
              {results && (
                <div role="listbox" aria-label="Risultati della ricerca" className="search-results absolute top-12 right-0 w-80 p-2 max-h-96 overflow-auto" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
                  {results.nodes?.map((n: any) => (<button type="button" role="option" key={n.id} onClick={() => {setActive('graph'); setSearch('');}} className="search-result"><Network size={14} className="text-indigo-400"/> {n.label}</button>))}
                  {results.projects?.map((p: any) => (<button type="button" role="option" key={p.id} onClick={() => {setActive('work'); setSearch('');}} className="search-result"><Rocket size={14} className="text-orange-400"/> {p.name}</button>))}
                  {results.notes?.map((n: any) => (<button type="button" role="option" key={n.id} onClick={() => {setActive('knowledge'); setSearch('');}} className="search-result"><FileText size={14} className="text-emerald-400"/> {n.title}</button>))}
                </div>
              )}
            </div>
            
            <button onClick={() => { setMobileSearchOpen(v => !v); window.setTimeout(() => searchInputRef.current?.focus(), 0); }} aria-label="Apri ricerca" className="md:hidden p-2 rounded-xl border" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><Search size={18}/></button>
            <button onClick={() => setQuickAddOpen(true)} className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-lg shadow-indigo-500/15 hover:-translate-y-0.5" style={{ background: "linear-gradient(135deg,var(--accent),#6366f1)" }}><Plus size={16} /> <span className="hidden md:inline">Nuova idea</span></button>
          </div>
        </header>
        {mobileSearchOpen && <div className="md:hidden absolute top-16 left-0 right-0 z-40 p-3 border-b shadow-xl" style={{ background: "var(--card)", borderColor: "var(--border)" }}><div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}><Search size={16}/><input ref={searchInputRef} autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca idee, progetti, note…" aria-label="Cerca nel tuo spazio" className="flex-1 bg-transparent outline-none text-sm min-w-0" style={{ color: "var(--text)" }}/><button onClick={() => {setSearch("");setResults(null);setMobileSearchOpen(false);}} className="text-xs">Chiudi</button></div>{search.length >= 2 && <div className="pt-2 max-h-64 overflow-auto">{results?.nodes?.map((n: any) => <button key={n.id} onClick={() => {setActive("graph");setSearch("");setMobileSearchOpen(false);}} className="block w-full text-left p-2 text-sm">{n.label}</button>)}{results?.projects?.map((p: any) => <button key={p.id} onClick={() => {setActive("work");setSearch("");setMobileSearchOpen(false);}} className="block w-full text-left p-2 text-sm">{p.name}</button>)}{results?.notes?.map((n: any) => <button key={n.id} onClick={() => {setActive("knowledge");setSearch("");setMobileSearchOpen(false);}} className="block w-full text-left p-2 text-sm">{n.title}</button>)}{results && !(results.nodes?.length || results.projects?.length || results.notes?.length) && <p className="p-3 text-xs">Nessun risultato.</p>}</div>}</div>}
        <div className="app-content flex-1 overflow-auto">
          <div className="app-content-inner min-h-full animate-enter">
            {active === "overview" && <Overview onNavigate={setActive} />}
            {active === "graph" && <GraphView />}
            {active === "creation" && <CreationHub />}
            {active === "work" && <WorkHub />}
            {active === "growth" && <GrowthHub />}
            
            {active === "opportunities" && <Opportunities />}
            {active === "nutrition" && <Nutrition />}
            
            
            {active === "knowledge" && <Knowledge />}
            
            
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