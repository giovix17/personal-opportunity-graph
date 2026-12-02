"use client";
import { useEffect, useState } from "react";
import { LayoutDashboard, Network, Zap, Lightbulb, Rocket, MessageSquare, Sun, Moon, GraduationCap, BookOpen, Route, TrendingUp, Sparkles, Settings, Brain } from "lucide-react";

const SECTIONS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "graph", label: "Personal Graph", icon: Network },
  { id: "capture", label: "Quick Capture", icon: Zap },
  { id: "incubator", label: "Idea Incubator", icon: Brain },
  { id: "opportunities", label: "Opportunities", icon: Lightbulb },
  { id: "projects", label: "Projects", icon: Rocket },
  { id: "skills", label: "Skill Academy", icon: GraduationCap },
  { id: "knowledge", label: "Knowledge Base", icon: BookOpen },
  { id: "learning", label: "Learning Path", icon: Route },
  { id: "market", label: "Market Intelligence", icon: TrendingUp },
  { id: "insights", label: "Insights", icon: Sparkles },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "chat", label: "AI Assistant", icon: MessageSquare },
];

export function Sidebar({ active, onChange }: { active: string; onChange: (id: string) => void }) {
  const [dark, setDark] = useState(true);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  return (
    <aside style={{ background: "var(--sidebar)", borderRight: "1px solid var(--border)" }} className="w-64 min-h-screen p-4 flex flex-col gap-1 transition-all duration-200 overflow-y-auto">
      <div className="mb-6 px-2 flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold">P</div>
        <div><div className="text-sm font-bold tracking-tight">Opportunity Graph</div><div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Personal Intelligence</div></div>
      </div>
      <div className="text-xs font-semibold mb-2 px-2" style={{ color: "var(--text-muted)" }}>MENU</div>
      {SECTIONS.map(s => {
        const Icon = s.icon; const isActive = active === s.id;
        return (
          <button key={s.id} onClick={() => onChange(s.id)} className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 shrink-0" style={{ background: isActive ? "var(--card)" : "transparent", color: isActive ? "var(--accent)" : "var(--text-muted)", boxShadow: isActive ? "0 1px 3px rgba(0,0,0,0.1)" : "none" }}>
            <Icon size={18} strokeWidth={isActive ? 2.5 : 2} /> {s.label}
          </button>
        );
      })}
      <div className="mt-auto pt-4 border-t shrink-0" style={{ borderColor: "var(--border)" }}>
        <button onClick={() => setDark(!dark)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm w-full transition-colors hover:bg-zinc-800" style={{ color: "var(--text-muted)" }}>{dark ? <Sun size={18} /> : <Moon size={18} />}{dark ? "Tema Chiaro" : "Tema Scuro"}</button>
      </div>
    </aside>
  );
}