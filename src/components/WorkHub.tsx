"use client";
import { useState } from "react";
import { Projects } from "@/components/Projects";
import { Planner } from "@/components/Planner";
import { Roadmap } from "@/components/Roadmap";
import { FolderKanban, CalendarDays, Route } from "lucide-react";

const tabs = [
  { id: "projects", label: "Progetti", icon: FolderKanban },
  { id: "planner", label: "Agenda", icon: CalendarDays },
  { id: "roadmap", label: "Roadmap", icon: Route },
] as const;

export function WorkHub() {
  const [active, setActive] = useState<"projects" | "planner" | "roadmap">("projects");
  return <div className="space-y-5 animate-enter">
    <p className="text-sm" style={{ color: "var(--text-muted)" }}>Dalle priorità alle attività: tutto ciò che serve per portare avanti i tuoi progetti.</p>
    <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl border" style={{ background: "var(--surface-soft)", borderColor: "var(--border)" }}>
      {tabs.map(tab => { const Icon = tab.icon; const selected = active === tab.id; return <button key={tab.id} onClick={() => setActive(tab.id)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm transition-all" style={{ background: selected ? "var(--card)" : "transparent", color: selected ? "var(--text)" : "var(--text-muted)", boxShadow: selected ? "var(--shadow-soft)" : "none", fontWeight: selected ? 650 : 500 }}><Icon size={16}/>{tab.label}</button>; })}
    </div>
    <div>{active === "projects" ? <Projects/> : active === "planner" ? <Planner/> : <Roadmap/>}</div>
  </div>;
}