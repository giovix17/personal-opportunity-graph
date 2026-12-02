"use client";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Sidebar } from "@/components/Sidebar";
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
import { Toaster } from "sonner";
import { Search, Bell, Plus, FileText, Rocket, Network } from "lucide-react";

const GraphView = dynamic(() => import("@/components/GraphView").then(m => m.GraphView), { ssr: false });

const TITLES: Record<string, string> = {
  overview: "Dashboard Overview", graph: "Personal Graph", capture: "Quick Capture", incubator: "Idea Incubator",
  opportunities: "Opportunity Engine", projects: "Project Studio", skills: "Skill Academy", knowledge: "Knowledge Base", learning: "Learning Path",
  market: "Market Intelligence", insights: "Insights & Evolution", settings: "Settings", chat: "AI Personal Assistant",
};

export default function Home() {
  const [active, setActive] = useState("overview");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any>(null);

  useEffect(() => {
    if (search.length < 2) { setResults(null); return; }
    const timer = setTimeout(() => { fetch(`/api/search?q=${search}`).then(r => r.json()).then(d => setResults(d)); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="flex min-h-screen">
      <Toaster position="top-right" richColors />
      <FocusTimer />
      <Sidebar active={active} onChange={setActive} />
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 flex items-center justify-between px-8 border-b relative z-50" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
          <h1 className="text-lg font-semibold">{TITLES[active]}</h1>
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border" style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--text-muted)" }}>
                <Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca ovunque..." className="bg-transparent outline-none w-48 text-sm" style={{ color: "var(--text)" }} />
              </div>
              {results && (
                <div className="absolute top-12 right-0 w-80 rounded-lg border shadow-xl p-2 max-h-96 overflow-auto" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
                  {results.nodes?.map((n: any) => (<div key={n.id} onClick={() => {setActive('graph'); setSearch('');}} className="flex items-center gap-2 p-2 hover:bg-black/10 rounded cursor-pointer text-sm"><Network size={14} className="text-indigo-400"/> {n.label}</div>))}
                  {results.projects?.map((p: any) => (<div key={p.id} onClick={() => {setActive('projects'); setSearch('');}} className="flex items-center gap-2 p-2 hover:bg-black/10 rounded cursor-pointer text-sm"><Rocket size={14} className="text-orange-400"/> {p.name}</div>))}
                  {results.notes?.map((n: any) => (<div key={n.id} onClick={() => {setActive('knowledge'); setSearch('');}} className="flex items-center gap-2 p-2 hover:bg-black/10 rounded cursor-pointer text-sm"><FileText size={14} className="text-emerald-400"/> {n.title}</div>))}
                </div>
              )}
            </div>
            <button className="p-2 rounded-md hover:bg-zinc-800" style={{ color: "var(--text-muted)" }}><Bell size={18} /></button>
            <button onClick={() => setActive('capture')} className="flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}><Plus size={16} /> Aggiungi</button>
          </div>
        </header>
        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-6xl mx-auto h-full">
            {active === "overview" && <Overview />}
            {active === "graph" && <GraphView />}
            {active === "capture" && <Capture />}
            {active === "incubator" && <Incubator />}
            {active === "opportunities" && <Opportunities />}
            {active === "projects" && <Projects />}
            {active === "skills" && <Skills />}
            {active === "knowledge" && <Knowledge />}
            {active === "learning" && <Learning />}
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