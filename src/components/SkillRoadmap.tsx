"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BookOpenCheck, BriefcaseBusiness, CheckCircle2, Clipboard, Lightbulb, RefreshCw, Target, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";

type LinkedItem = { id: string; name: string; status: string; evidence: string; openTasks?: number; weightedScore?: number | null };
type RoadmapSkill = {
  id: string; name: string; category: string; currentLevel: number; targetLevel: number;
  gap: number; priorityScore: number; linkedProjects: LinkedItem[]; linkedOpportunities: LinkedItem[];
  activeSprint: { id: string; name: string; status: string; openTasks: number; totalTasks: number } | null;
  reasons: string[]; recommendation: string;
};
type Filter = "all" | "gap" | "connected";

function buildSprint(skill: RoadmapSkill) {
  const project = skill.linkedProjects[0];
  const opportunity = skill.linkedOpportunities[0];
  const context = project?.name || opportunity?.name;
  const practice = project
    ? `Applica ${skill.name} a una piccola attività del progetto “${project.name}” e produci un risultato che si possa mostrare.`
    : opportunity
      ? `Verifica se ${skill.name} serve davvero per l'opportunità “${opportunity.name}”: realizza una prova circoscritta, senza assumere che il collegamento sia già validato.`
      : `Crea un mini-progetto autonomo che dimostri ${skill.name} con un risultato concreto e condivisibile.`;
  const target = skill.gap > 0
    ? `Rivaluta il tuo livello da ${skill.currentLevel}/5 verso l'obiettivo dichiarato di ${skill.targetLevel}/5.`
    : `Verifica se il livello ${skill.currentLevel}/5 è ancora realistico e aggiorna l'obiettivo se necessario.`;
  return [
    { window: "Giorni 1–2", title: "Definisci il risultato", detail: `Scrivi cosa saprai fare con ${skill.name} al termine dello sprint. Scegli un output piccolo e osservabile.`, deliverable: "Una definizione di completamento in 2–3 criteri." },
    { window: "Giorni 3–6", title: "Apprendi solo ciò che serve", detail: `Studia i concetti essenziali di ${skill.name} legati al risultato. Evita di accumulare risorse senza applicarle.`, deliverable: "Un appunto operativo e un esercizio guidato completato." },
    { window: "Giorni 7–10", title: "Costruisci una prova pratica", detail: practice, deliverable: context ? `Una prima versione collegata a “${context}”.` : "Un prototipo, caso pratico o esercizio dimostrabile." },
    { window: "Giorni 11–14", title: "Verifica e aggiorna il livello", detail: `Chiedi un feedback o confronta il risultato con i criteri iniziali. ${target}`, deliverable: "Un risultato verificabile, una lezione appresa e un livello aggiornato." },
  ];
}

export function SkillRoadmap() {
  const [items, setItems] = useState<RoadmapSkill[]>([]);
  const [methodology, setMethodology] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [startingSkillId, setStartingSkillId] = useState<string | null>(null);
  const [startedSkills, setStartedSkills] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/growth/roadmap", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mappa non disponibile.");
      setItems(Array.isArray(data.items) ? data.items : []);
      setMethodology(typeof data.methodology === "string" ? data.methodology : "");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Errore nel caricamento della mappa.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const summary = useMemo(() => ({
    tracked: items.length,
    gaps: items.filter(item => item.gap > 0).length,
    connected: items.filter(item => item.linkedProjects.length > 0 || item.linkedOpportunities.length > 0).length,
    achieved: items.filter(item => item.gap === 0).length,
  }), [items]);

  const visibleItems = useMemo(() => items.filter(item => {
    if (filter === "gap") return item.gap > 0;
    if (filter === "connected") return item.linkedProjects.length > 0 || item.linkedOpportunities.length > 0;
    return true;
  }), [items, filter]);

  const startSprint = async (skill: RoadmapSkill) => {
    if (startingSkillId) return;
    setStartingSkillId(skill.id);
    try {
      const response = await fetch("/api/growth/sprints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skillId: skill.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Non è stato possibile avviare lo sprint.");
      setStartedSkills(current => ({ ...current, [skill.id]: data.project.id }));
      toast.success("Sprint avviato: progetto creato con 4 attività.");
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Avvio dello sprint non riuscito.");
    } finally {
      setStartingSkillId(null);
    }
  };

  const copySprint = async (skill: RoadmapSkill) => {
    const sprint = buildSprint(skill);
    const text = [
      `SPRINT DI CRESCITA · ${skill.name}`,
      `Livello: ${skill.currentLevel}/5 · Obiettivo: ${skill.targetLevel}/5`,
      ...sprint.flatMap(step => [`\n${step.window} — ${step.title}`, step.detail, `Deliverable: ${step.deliverable}`]),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Sprint copiato negli appunti.");
    } catch {
      toast.error("Copia non disponibile in questo browser.");
    }
  };

  return (
    <section className="space-y-5 rounded-[24px] border p-5 md:p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.18em]" style={{ color: "var(--accent)" }}><Target size={14}/> Skill intelligence</div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Dove investire nella tua crescita</h2>
          <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--text-muted)" }}>Dai livelli che hai dichiarato ai progetti reali: individua il gap più utile e trasformalo in uno sprint di 14 giorni.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>{loading ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>

      {!loading && items.length > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Competenze", value: summary.tracked, detail: "Monitorate" },
          { label: "Gap aperti", value: summary.gaps, detail: "Sotto il target" },
          { label: "Collegate", value: summary.connected, detail: "A progetti o opportunità" },
          { label: "Target raggiunti", value: summary.achieved, detail: "Da consolidare" },
        ].map(metric => <div key={metric.label} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}>
          <div className="text-2xl font-semibold tabular-nums">{metric.value}</div><div className="mt-1 text-xs font-medium">{metric.label}</div><div className="mt-0.5 text-[10px]" style={{ color: "var(--text-muted)" }}>{metric.detail}</div>
        </div>)}
      </div>}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtra competenze">
        {([{ id: "all", label: "Tutte" }, { id: "gap", label: "Con gap" }, { id: "connected", label: "Collegate al lavoro" }] as const).map(option =>
          <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => setFilter(option.id)} className="rounded-full border px-3 py-1.5 text-xs font-medium transition-colors" style={{ borderColor: filter === option.id ? "var(--accent)" : "var(--border)", background: filter === option.id ? "var(--surface-soft)" : "transparent", color: filter === option.id ? "var(--text)" : "var(--text-muted)" }}>{option.label}</button>
        )}
      </div>

      {loading ? <div className="grid gap-3 md:grid-cols-2">{[0,1].map(i => <div key={i} className="h-40 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>)}</div>
      : error ? <div className="rounded-2xl border p-5 text-sm" style={{ borderColor: "var(--border)" }}><p role="alert">{error}</p><button onClick={() => void load()} className="mt-3 text-xs font-semibold" style={{ color: "var(--accent)" }}>Riprova</button></div>
      : items.length === 0 ? <div className="rounded-2xl border border-dashed p-6 text-center" style={{ borderColor: "var(--border)" }}><BookOpenCheck size={24} className="mx-auto mb-2" style={{ color: "var(--accent)" }}/><p className="text-sm font-medium">Aggiungi le tue prime competenze</p><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Quando avrai registrato competenze, progetti o opportunità, qui vedrai le connessioni utili.</p></div>
      : visibleItems.length === 0 ? <div className="rounded-2xl p-5 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Nessuna competenza corrisponde a questo filtro.</div>
      : <div className="grid gap-3 md:grid-cols-2">
        {visibleItems.slice(0, 12).map(skill => {
          const expanded = expandedId === skill.id;
          const sprint = buildSprint(skill);
          return <article key={skill.id} className="rounded-2xl border p-4" style={{ borderColor: expanded ? "var(--accent)" : "var(--border)", background: "var(--bg)" }}>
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
            {skill.activeSprint && <div className="mt-3 rounded-xl border p-3" style={{ borderColor: "var(--accent)", background: "var(--surface-soft)" }}>
              <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>Sprint attivo</span><span className="text-[10px] tabular-nums" style={{ color: "var(--text-muted)" }}>{skill.activeSprint.totalTasks - skill.activeSprint.openTasks}/{skill.activeSprint.totalTasks} completate</span></div>
              <p className="mt-1 text-xs font-medium">{skill.activeSprint.name}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--bg)" }}><div className="h-full rounded-full" style={{ width: `${skill.activeSprint.totalTasks ? (skill.activeSprint.totalTasks - skill.activeSprint.openTasks) / skill.activeSprint.totalTasks * 100 : 0}%`, background: "var(--accent)" }}/></div>
              <p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Gestisci le attività nel portafoglio Progetti.</p>
            </div>}
            <div className="mt-4 rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}><TrendingUp size={12}/> Prossimo passo</div><p className="mt-1 text-xs leading-relaxed">{skill.recommendation}</p></div>
            <button type="button" onClick={() => setExpandedId(expanded ? null : skill.id)} aria-expanded={expanded} className="mt-3 flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold" style={{ borderColor: "var(--border)" }}>
              <span className="inline-flex items-center gap-2"><Target size={13}/> {expanded ? "Nascondi sprint" : "Costruisci sprint di 14 giorni"}</span>{expanded ? <X size={13}/> : <ArrowUpRight size={13}/>}
            </button>
            {expanded && <div className="mt-4 space-y-3">
              <div><div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>Piano operativo · 2 settimane</div><p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>Un percorso pratico generato dai tuoi dati. Non crea attività o modifiche nel database.</p></div>
              <div className="space-y-2">
                {sprint.map((step, stepIndex) => <div key={step.window} className="flex gap-3 rounded-xl border p-3" style={{ borderColor: "var(--border)" }}>
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}>{stepIndex + 1}</div>
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-[9px] font-semibold" style={{ color: "var(--accent)" }}>{step.window}</span><span className="text-xs font-semibold">{step.title}</span></div><p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{step.detail}</p><p className="mt-2 text-[10px]"><CheckCircle2 size={11} className="mr-1 inline" style={{ color: "var(--accent)" }}/>{step.deliverable}</p></div>
                </div>)}
              </div>
              {skill.activeSprint || startedSkills[skill.id] ? <p className="rounded-xl border p-3 text-xs font-medium" style={{ borderColor: "var(--border)", color: "var(--accent)" }}>Sprint già avviato · continua dal portafoglio Progetti</p> : <button type="button" onClick={() => void startSprint(skill)} disabled={startingSkillId !== null} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><Target size={13}/>{startingSkillId === skill.id ? "Avvio in corso…" : "Avvia sprint come progetto"}</button>}
              <button type="button" onClick={() => void copySprint(skill)} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border)" }}><Clipboard size={13}/> Copia il piano</button>
            </div>}
          </article>;
        })}
      </div>}
      {methodology && <p className="text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}><ArrowUpRight size={11} className="mr-1 inline"/>{methodology}</p>}
      <p className="text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>La priorità è un indice orientativo, non una valutazione oggettiva del tuo valore: considera gap dichiarato e collegamenti presenti nei dati. Le associazioni testuali vanno verificate.</p>
    </section>
  );
}
