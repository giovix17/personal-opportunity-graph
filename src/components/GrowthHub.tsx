"use client";
import { useState } from "react";
import { Skills } from "@/components/Skills";
import { Learning } from "@/components/Learning";
import { GraduationCap, Route, Sprout } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";

export function GrowthHub() {
  const [active, setActive] = useState<"skills" | "learning">("skills");
  return <div className="workspace-page animate-enter">
    <SectionHeader eyebrow="Sviluppo personale" title="Competenze e crescita" description="Rendi visibili le capacità che possiedi e costruisci percorsi realistici per sviluppare quelle che ti servono." icon={<Sprout size={20}/>}/>
      <section className="hub-spotlight hub-growth"><div><span className="hub-spotlight-kicker">PERSONAL GROWTH <i/> COMPOUND YOUR SKILLS</span><h2>Costruisci capacità che <span>aprono possibilità.</span></h2><p>Misura il punto di partenza, individua i gap e investi il tuo tempo nelle competenze che possono cambiare il tuo prossimo passo.</p></div><div className="hub-spotlight-mark"><Sprout size={28}/><span>02</span></div></section>
    <div className="workspace-section hub-workspace-section">
      <div className="workspace-tabs workspace-tabs-rich" role="tablist" aria-label="Aree di crescita">
        <button role="tab" aria-selected={active === "skills"} onClick={() => setActive("skills")} className="workspace-tab"><GraduationCap size={17}/><span className="workspace-tab-copy"><span>Competenze</span><small>Il tuo patrimonio attuale</small></span></button>
        <button role="tab" aria-selected={active === "learning"} onClick={() => setActive("learning")} className="workspace-tab"><Route size={17}/><span className="workspace-tab-copy"><span>Apprendimento</span><small>Percorsi e prossimi passi</small></span></button>
      </div>
      <div className="workspace-panel" role="tabpanel">{active === "skills" ? <Skills/> : <Learning/>}</div>
    </div>
  </div>;
}
