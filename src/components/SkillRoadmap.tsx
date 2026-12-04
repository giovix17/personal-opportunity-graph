"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpenCheck, BriefcaseBusiness, Lightbulb, RefreshCw, Target, TrendingUp } from "lucide-react";
import { toast } from "sonner";

type LinkedItem = { id: string; name: string; status: string; evidence: string; openTasks?: number; weightedScore?: number | null };
type RoadmapSkill = {
  id: string; name: string; category: string; currentLevel: number; targetLevel: number;
  gap: number; priorityScore: number; linkedProjects: LinkedItem[]; linkedOpportunities: LinkedItem[];
  reasons: string[]; recommendation: string;
};

export function SkillRoadmap() {
  const [items, setItems] = useState<RoadmapSkill[]>([]);
  const [methodology, setMethodology] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/growth/roadmap", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mappa non disponibile.");
      setItems(Array.isArray(data.items) ? data.items : []);
      setMethodology(typeof data.methodology === "string" ? data.methodology : "");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento della mappa.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <section className="space-y-4 rounded-[24px] border p-5 md:p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.18em]" style={{ color: "var(--accent)" }}><Target size={14}/> Skill intelligence</div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Dove investire nella tua crescita</h2>
          <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--text-muted)" }}>Le competenze vengono messe in relazione con i progetti e le opportunità che hai già registrato.</p>
        </div>
        <button onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13}/>{loading ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>

      {loading ? <div className="grid gap-3 md:grid-cols-2">{[0,1].map(i => <div key={i} className="h-40 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>)}</div>
      : items.length === 0 ? <div className="rounded-2xl border border-dashed p-6 text-center" style={{ borderColor: "var(--border)" }}><BookOpenCheck size={24} className="mx-auto mb-2" style={{ color: "var(--accent)" }}/><p className="text-sm font-medium">Aggiungi le tue prime competenze</p><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Quando avrai registrato competenze, progetti o opportunità, qui vedrai le connessioni utili.</p></div>
      : <div className="grid gap-3 md:grid-cols-2">
        {items.slice(0, 8).map(skill => <article key={skill.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>{skill.category}</span><h3 className="mt-1 truncate text-base font-semibold">{skill.name}</h3></div>
            <span className="shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}>Priorità {skill.priorityScore}/100</span>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs"><span style={{ color: "var(--text-muted)" }}>Livello attuale</span><strong>{skill.currentLevel}/5 <span className="font-normal" style={{ color: "var(--text-muted)" }}>→ {skill.targetLevel}/5</span></strong></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: `${skill.currentLevel / 5 * 100}%`, background: "var(--accent)" }}/></div>
          <div className="mt-3 space-y-1">{skill.reasons.slice(0, 3).map((reason, i) => <p key={i} className="text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>• {reason}</p>)}</div>
          {(skill.linkedProjects.length > 0 || skill.linkedOpportunities.length > 0) && <div className="mt-3 flex flex-wrap gap-2">
            {skill.linkedProjects.slice(0, 2).map(project => <span key={project.id} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px]" style={{ background: "rgba(99,102,241,.10)", color: "var(--text)" }}><BriefcaseBusiness size={11}/>{project.name}</span>)}
            {skill.linkedOpportunities.slice(0, 2).map(opportunity => <span key={opportunity.id} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px]" style={{ background: "rgba(16,185,129,.10)", color: "var(--text)" }}><Lightbulb size={11}/>{opportunity.name}</span>)}
          </div>}
          <div className="mt-4 rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}><TrendingUp size={12}/> Prossimo passo</div><p className="mt-1 text-xs leading-relaxed">{skill.recommendation}</p></div>
        </article>)}
      </div>}
      {methodology && <p className="text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}><ArrowUpRight size={11} className="mr-1 inline"/>{methodology}</p>}
    </section>
  );
}
