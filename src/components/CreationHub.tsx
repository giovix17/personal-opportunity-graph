"use client";
import { useState } from "react";
import { Capture } from "@/components/Capture";
import { Incubator } from "@/components/Incubator";
import { Sparkles, Brain, Lightbulb } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";

const tabs = [
  { id: "capture", label: "Raccolta", hint: "Salva ciò che conta", icon: Sparkles },
  { id: "ideas", label: "Incubatore", hint: "Dai forma alle intuizioni", icon: Brain },
] as const;

export function CreationHub() {
  const [active, setActive] = useState<"capture" | "ideas">("capture");
  return <div className="workspace-page animate-enter">
    <SectionHeader eyebrow="Esplorazione" title="Cattura e idee" description="Un punto di ingresso semplice per raccogliere spunti, organizzarli e capire quali meritano di diventare qualcosa." icon={<Lightbulb size={20}/>}/>
      <section className="hub-spotlight hub-creation"><div><span className="hub-spotlight-kicker">IDEA INTAKE <i/> CAPTURE THE SIGNAL</span><h2>Non lasciare che le intuizioni <span>vadano perdute.</span></h2><p>Cattura velocemente ciò che ti incuriosisce, poi trasformalo in conoscenza, esperimenti e progetti quando è il momento giusto.</p></div><div className="hub-spotlight-mark"><Lightbulb size={28}/><span>03</span></div></section>
    <div className="workspace-section hub-workspace-section">
      <div className="workspace-tabs workspace-tabs-rich" role="tablist" aria-label="Raccolta e sviluppo delle idee">
        {tabs.map(tab => { const Icon = tab.icon; const selected = active === tab.id; return <button key={tab.id} role="tab" aria-selected={selected} onClick={() => setActive(tab.id)} className="workspace-tab"><Icon size={17}/><span className="workspace-tab-copy"><span>{tab.label}</span><small>{tab.hint}</small></span></button>; })}
      </div>
      <div className="workspace-panel" role="tabpanel">{active === "capture" ? <Capture/> : <Incubator/>}</div>
    </div>
  </div>;
}
