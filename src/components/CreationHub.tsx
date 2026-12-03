"use client";
import { useState } from "react";
import { Capture } from "@/components/Capture";
import { Incubator } from "@/components/Incubator";
import { Sparkles, Brain } from "lucide-react";

const tabs = [
  { id: "capture", label: "Raccogli contenuti", description: "Testi, link e immagini", icon: Sparkles },
  { id: "ideas", label: "Esplora le idee", description: "Chiarisci e valuta intuizioni", icon: Brain },
] as const;

export function CreationHub() {
  const [active, setActive] = useState<"capture" | "ideas">("capture");
  return <div className="space-y-5 animate-enter">
    <div>
      <p className="text-sm" style={{ color: "var(--text-muted)" }}>Un unico spazio per raccogliere informazioni e trasformare intuizioni in possibilità concrete.</p>
    </div>
    <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl border" style={{ background: "var(--surface-soft)", borderColor: "var(--border)" }}>
      {tabs.map(tab => { const Icon = tab.icon; const selected = active === tab.id; return <button key={tab.id} onClick={() => setActive(tab.id)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm transition-all" style={{ background: selected ? "var(--card)" : "transparent", color: selected ? "var(--text)" : "var(--text-muted)", boxShadow: selected ? "var(--shadow-soft)" : "none", fontWeight: selected ? 650 : 500 }}><Icon size={16}/><span>{tab.label}</span></button>; })}
    </div>
    <div>{active === "capture" ? <Capture/> : <Incubator/>}</div>
  </div>;
}