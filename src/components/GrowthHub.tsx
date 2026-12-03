"use client";
import { useState } from "react";
import { Skills } from "@/components/Skills";
import { Learning } from "@/components/Learning";
import { GraduationCap, Route } from "lucide-react";

export function GrowthHub() {
  const [active, setActive] = useState<"skills" | "learning">("skills");
  return <div className="space-y-5 animate-enter">
    <p className="text-sm" style={{ color: "var(--text-muted)" }}>Monitora ciò che sai fare e costruisci percorsi per sviluppare nuove competenze.</p>
    <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl border" style={{ background: "var(--surface-soft)", borderColor: "var(--border)" }}>
      <button onClick={() => setActive("skills")} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm" style={{ background: active === "skills" ? "var(--card)" : "transparent", color: active === "skills" ? "var(--text)" : "var(--text-muted)", boxShadow: active === "skills" ? "var(--shadow-soft)" : "none", fontWeight: active === "skills" ? 650 : 500 }}><GraduationCap size={16}/>Competenze</button>
      <button onClick={() => setActive("learning")} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm" style={{ background: active === "learning" ? "var(--card)" : "transparent", color: active === "learning" ? "var(--text)" : "var(--text-muted)", boxShadow: active === "learning" ? "var(--shadow-soft)" : "none", fontWeight: active === "learning" ? 650 : 500 }}><Route size={16}/>Apprendimento</button>
    </div>
    <div>{active === "skills" ? <Skills/> : <Learning/>}</div>
  </div>;
}