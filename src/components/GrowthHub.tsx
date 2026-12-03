"use client";
import { useState } from "react";
import { Skills } from "@/components/Skills";
import { Learning } from "@/components/Learning";
import { GraduationCap, Route } from "lucide-react";

export function GrowthHub() {
  const [active, setActive] = useState<"skills" | "learning">("skills");
  return <div className="space-y-5 animate-enter">
    <p className="text-sm" style={{ color: "var(--text-muted)" }}>Monitora ciò che sai fare e costruisci percorsi per sviluppare nuove competenze.</p>
    <div className="workspace-tabs" role="group" aria-label="Sezioni di competenze e crescita">
      <button onClick={() => setActive("skills")} className="workspace-tab" aria-pressed={active === "skills"}><GraduationCap size={16}/>Competenze</button>
      <button onClick={() => setActive("learning")} className="workspace-tab" aria-pressed={active === "learning"}><Route size={16}/>Apprendimento</button>
    </div>
    <div>{active === "skills" ? <Skills/> : <Learning/>}</div>
  </div>;
}