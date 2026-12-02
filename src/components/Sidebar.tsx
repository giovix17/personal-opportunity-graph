"use client";
import { useEffect, useState } from "react";
import { LayoutDashboard, Network, Zap, Lightbulb, Rocket, MessageSquare, Sun, Moon, GraduationCap, BookOpen, Route, TrendingUp, Sparkles, Settings, Brain, X, Calendar, CalendarDays, PenTool } from "lucide-react";

const SECTIONS = [
  { group: "PANORAMICA", items: [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "graph", label: "Mappa Mentale", icon: Network },
  ]},
  { group: "GENERA IDEE", items: [
    { id: "capture", label: "Aggiungi Pensieri", icon: Zap },
    { id: "planner", label: "Agenda AI", icon: Calendar },
    { id: "incubator", label: "Brainstorming", icon: Brain },
    { id: "opportunities", label: "Opportunità", icon: Lightbulb },
  ]},
  { group: "LAVORA E IMPARA", items: [
    { id: "projects", label: "I tuoi Progetti", icon: Rocket },
    { id: "skills", label: "Le tue Competenze", icon: GraduationCap },
    { id: "learning", label: "Percorsi di Apprendimento", icon: Route },
    { id: "roadmap", label: "Roadmap Visuale", icon: CalendarDays },
    { id: "thesis", label: "Tesi & Ricerca", icon: PenTool },
  ]},
  { group: "STRUMENTI AVANZATI", items: [
    { id: "knowledge", label: "Note e Documenti", icon: BookOpen },
    { id: "market", label: "Analisi di Mercato", icon: TrendingUp },
    { id: "insights", label: "I tuoi Progressi", icon: Sparkles },
    { id: "chat", label: "Assistente AI", icon: MessageSquare },
  ]}
];

export function Sidebar({ active, onChange, isOpen, onClose }: { active: string; onChange: (id: string) => void; isOpen: boolean; onClose: () => void }) {
  const [dark, setDark] = useState(true);
  useEffect(() => {
    const saved = window.localStorage.getItem("pog_theme");
    if (saved === "light" || saved === "dark") setDark(saved === "dark");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem("pog_theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={onClose} />}
      <aside className={`fixed md:static inset-y-0 left-0 z-50 w-64 flex flex-col gap-1 transition-transform duration-300 ${isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`} style={{ background: "var(--sidebar)", borderRight: "1px solid var(--border)" }}>
        <div className="p-4 flex flex-col h-full overflow-y-auto">
          <div className="mb-6 px-2 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold">P</div>
              <div><div className="text-sm font-bold tracking-tight">Opportunity Graph</div><div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Personal AI</div></div>
            </div>
            <button onClick={onClose} aria-label="Chiudi menu" className="md:hidden p-1 text-zinc-400 hover:text-white"><X size={20}/></button>
          </div>
          {SECTIONS.map(section => (
            <div key={section.group} className="mb-4">
              <div className="text-[10px] font-bold mb-1 px-2 tracking-wider" style={{ color: "var(--text-muted)" }}>{section.group}</div>
              {section.items.map(s => {
                const Icon = s.icon; const isActive = active === s.id;
                return (
                  <button key={s.id} aria-current={isActive ? "page" : undefined} onClick={() => { onChange(s.id); onClose(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 mb-0.5" style={{ background: isActive ? "var(--card)" : "transparent", color: isActive ? "var(--accent)" : "var(--text-muted)", boxShadow: isActive ? "0 1px 3px rgba(0,0,0,0.1)" : "none" }}>
                    <Icon size={16} strokeWidth={isActive ? 2.5 : 2} /> {s.label}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="mt-auto pt-4 border-t shrink-0 space-y-1" style={{ borderColor: "var(--border)" }}>
            <button onClick={() => { onChange("settings"); onClose(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-zinc-800" style={{ color: "var(--text-muted)" }}><Settings size={16} /> Impostazioni</button>
            <button onClick={() => setDark(!dark)} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-zinc-800" style={{ color: "var(--text-muted)" }}>{dark ? <Sun size={16} /> : <Moon size={16} />} {dark ? "Tema Chiaro" : "Tema Scuro"}</button>
          </div>
        </div>
      </aside>
    </>
  );
}
