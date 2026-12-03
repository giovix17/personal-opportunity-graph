"use client";
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Network, Zap, Lightbulb, Rocket, MessageSquare, Sun, Moon,
  GraduationCap, BookOpen, Route, TrendingUp, Sparkles, Settings, Brain, X,
  Calendar, CalendarDays, PenTool, ChevronDown, Compass, FolderKanban, Library,
} from "lucide-react";

const GROUPS = [
  { id: "create", label: "Crea e sviluppa", icon: Layers, items: [
    { id: "creation", label: "Cattura e idee", icon: Sparkles },
    { id: "opportunities", label: "Opportunità", icon: Lightbulb },
  ]},
  { id: "work", label: "Organizza e realizza", icon: FolderKanban, items: [
    { id: "work", label: "Progetti e pianificazione", icon: FolderKanban },
  ]},
  { id: "growth", label: "Cresci e approfondisci", icon: GraduationCap, items: [
    { id: "growth", label: "Competenze e apprendimento", icon: GraduationCap },
    { id: "thesis", label: "Tesi e ricerca", icon: PenTool },
  ]},
  { id: "explore", label: "Esplora e consulta", icon: Compass, items: [
    { id: "graph", label: "Mappa personale", icon: Network },
    { id: "knowledge", label: "Note e documenti", icon: BookOpen },
    { id: "market", label: "Analisi di mercato", icon: TrendingUp },
    { id: "insights", label: "Progressi e insight", icon: Sparkles },
    { id: "chat", label: "Assistente AI", icon: MessageSquare },
  ]},
];se client";
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Network, Zap, Lightbulb, Rocket, MessageSquare, Sun, Moon,
  GraduationCap, BookOpen, Route, TrendingUp, Sparkles, Settings, Brain, X,
  Calendar, CalendarDays, PenTool, ChevronDown, Compass, FolderKanban, Library,
} from "lucide-react";

const GROUPS = [
  { id: "create", label: "Crea e sviluppa idee", icon: Sparkles, items: [
    { id: "capture", label: "Cattura un pensiero", icon: Zap },
    { id: "incubator", label: "Brainstorming", icon: Brain },
    { id: "opportunities", label: "Opportunità", icon: Lightbulb },
  ]},
  { id: "work", label: "Organizza il lavoro", icon: FolderKanban, items: [
    { id: "projects", label: "Progetti", icon: Rocket },
    { id: "planner", label: "Agenda", icon: Calendar },
    { id: "roadmap", label: "Roadmap", icon: CalendarDays },
  ]},
  { id: "growth", label: "Competenze e crescita", icon: GraduationCap, items: [
    { id: "skills", label: "Competenze", icon: GraduationCap },
    { id: "learning", label: "Apprendimento", icon: Route },
    { id: "thesis", label: "Tesi e ricerca", icon: PenTool },
  ]},
  { id: "explore", label: "Esplora e consulta", icon: Compass, items: [
    { id: "graph", label: "Mappa personale", icon: Network },
    { id: "knowledge", label: "Note e documenti", icon: BookOpen },
    { id: "market", label: "Analisi di mercato", icon: TrendingUp },
    { id: "insights", label: "Progressi e insight", icon: Sparkles },
    { id: "chat", label: "Assistente AI", icon: MessageSquare },
  ]},
];

export function Sidebar({ active, onChange, isOpen, onClose }: {
  active: string; onChange: (id: string) => void; isOpen: boolean; onClose: () => void;
}) {
  const [dark, setDark] = useState(true);
  const activeGroup = useMemo(() => GROUPS.find(group => group.items.some(item => item.id === active))?.id || null, [active]);
  const [expanded, setExpanded] = useState<string | null>(activeGroup);

  useEffect(() => {
    const saved = window.localStorage.getItem("pog_theme");
    if (saved === "light" || saved === "dark") setDark(saved === "dark");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem("pog_theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    if (activeGroup) setExpanded(activeGroup);
  }, [activeGroup]);

  const navigate = (id: string) => { onChange(id); onClose(); };

  return (
    <>
      {isOpen && <button aria-label="Chiudi menu" className="fixed inset-0 bg-black/55 backdrop-blur-sm z-40 md:hidden" onClick={onClose} />}
      <aside className={`fixed md:static inset-y-0 left-0 z-50 w-[276px] flex flex-col transition-transform duration-300 ${isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
        style={{ background: "var(--sidebar)", borderRight: "1px solid var(--border)" }}>
        <div className="p-4 flex flex-col h-full overflow-y-auto">
          <div className="mb-7 px-2 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg shadow-indigo-500/20"
                style={{ background: "linear-gradient(145deg,#818cf8,#6366f1 55%,#4f46e5)" }}>
                <Network size={20} strokeWidth={2.2}/>
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-bold tracking-tight truncate">Opportunity Graph</div>
                <div className="text-[10px] uppercase tracking-[.18em] mt-0.5" style={{ color: "var(--text-muted)" }}>Personal intelligence</div>
              </div>
            </div>
            <button onClick={onClose} aria-label="Chiudi menu" className="md:hidden p-2 rounded-lg hover:bg-white/5" style={{ color: "var(--text-muted)" }}><X size={18}/></button>
          </div>

          <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[.18em]" style={{ color: "var(--text-muted)" }}>Il tuo spazio</div>
          <button onClick={() => navigate("overview")} aria-current={active === "overview" ? "page" : undefined}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-all mb-3"
            style={{ background: active === "overview" ? "color-mix(in srgb, var(--accent) 13%, var(--card))" : "transparent", color: active === "overview" ? "var(--accent)" : "var(--text-muted)", border: active === "overview" ? "1px solid color-mix(in srgb, var(--accent) 25%, transparent)" : "1px solid transparent" }}>
            <LayoutDashboard size={18}/> Panoramica
          </button>

          <div className="space-y-1">
            {GROUPS.map(group => {
              const Icon = group.icon;
              const isOpenGroup = expanded === group.id;
              const hasActive = group.items.some(item => item.id === active);
              return (
                <section key={group.id} className="rounded-xl overflow-hidden">
                  <button type="button" aria-expanded={isOpenGroup} onClick={() => setExpanded(isOpenGroup ? null : group.id)}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors hover:bg-white/[0.04]"
                    style={{ color: hasActive ? "var(--text)" : "var(--text-muted)", background: hasActive && !isOpenGroup ? "var(--surface-soft)" : "transparent" }}>
                    <Icon size={17} className={hasActive ? "text-indigo-400" : ""}/>
                    <span className="flex-1 text-[13px] font-semibold">{group.label}</span>
                    <span className="text-[10px] tabular-nums mr-1" style={{ color: "var(--text-muted)" }}>{group.items.length}</span>
                    <ChevronDown size={15} className={`transition-transform duration-200 ${isOpenGroup ? "rotate-180" : ""}`}/>
                  </button>
                  {isOpenGroup && (
                    <div className="ml-[21px] pl-4 py-1 space-y-0.5" style={{ borderLeft: "1px solid var(--border)" }}>
                      {group.items.map(item => {
                        const ItemIcon = item.icon;
                        const selected = active === item.id;
                        return <button key={item.id} onClick={() => navigate(item.id)} aria-current={selected ? "page" : undefined}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] text-left transition-all"
                          style={{ background: selected ? "color-mix(in srgb, var(--accent) 13%, transparent)" : "transparent", color: selected ? "var(--accent)" : "var(--text-muted)", fontWeight: selected ? 650 : 450 }}>
                          <ItemIcon size={15} strokeWidth={selected ? 2.4 : 1.8}/>{item.label}
                        </button>;
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <div className="mt-auto pt-4 border-t shrink-0 space-y-1" style={{ borderColor: "var(--border)" }}>
            <button onClick={() => navigate("settings")} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors hover:bg-white/[0.04]"
              style={{ color: active === "settings" ? "var(--accent)" : "var(--text-muted)" }}><Settings size={17}/> Impostazioni</button>
            <button onClick={() => setDark(!dark)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors hover:bg-white/[0.04]" style={{ color: "var(--text-muted)" }}>
              {dark ? <Sun size={17}/> : <Moon size={17}/>} {dark ? "Passa al tema chiaro" : "Passa al tema scuro"}
            </button>
            <div className="px-3 pt-3 text-[10px]" style={{ color: "var(--text-muted)" }}>Uno spazio unico per trasformare idee in progressi.</div>
          </div>
        </div>
      </aside>
    </>
  );
}
