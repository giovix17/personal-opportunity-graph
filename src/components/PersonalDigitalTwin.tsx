"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowUpRight, BadgeCheck, BrainCircuit, BriefcaseBusiness, Clock3, Compass, FlaskConical, Lightbulb, RefreshCw, Save, ShieldCheck, Sparkles, Target } from "lucide-react";

type OpportunityCandidate = { key: string; title: string; angle: string; evidence: Array<{ id: string; label: string; type: string }>; rationale: string; experiment: string; skillGap: string | null; score: number; scoreExplanation: string[]; evidenceStrength: "strong" | "moderate" };

type TwinData = {
  facts: Array<{ id: string; propertyKey: string; value: string; contextKey: string | null; sourceType: string; sourceTitle: string | null; confidence: number; lastVerifiedAt: string | null; confirmedAt: string | null }>;
  skills: Array<{ id: string; name: string; category: string; currentLevel: number; targetLevel: number }>;
  projects: Array<{ id: string; name: string; description: string; status: string; updatedAt: string; tasks: { total: number; completed: number } }>;
  opportunities: Array<{ id: string; name: string; description: string; status: string; weightedScore: number | null; updatedAt: string }>;
  trustedSignals: Array<{ id: string; label: string; type: string; confidence: string }>;
  hypotheses: Array<{ id: string; label: string; type: string; updatedAt: string }>;
  generatedAt: string;
  methodology: string;
};

const dateLabel = (value: string) => new Intl.DateTimeFormat("it-IT", { dateStyle: "medium" }).format(new Date(value));
const statusLabel: Record<string, string> = { IDEA: "Idea", RESEARCH: "Ricerca", DEVELOPMENT: "In sviluppo", COMPLETED: "Completato", NEW: "Nuova", IN_PROGRESS: "In corso", PAUSED: "In pausa" };

function SectionHeading({ icon: Icon, title, detail, count }: { icon: typeof BrainCircuit; title: string; detail: string; count?: number }) {
  return <div className="mb-3 flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Icon size={15}/></span><div className="min-w-0"><h4 className="text-sm font-semibold">{title}</h4><p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{detail}</p></div></div>{count !== undefined && <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>{count}</span>}</div>;
}

export function PersonalDigitalTwin() {
  const [data, setData] = useState<TwinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState<OpportunityCandidate[]>([]);
  const [savingCandidate, setSavingCandidate] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [response, opportunityResponse] = await Promise.all([
        fetch("/api/intelligence/digital-twin", { cache: "no-store" }),
        fetch("/api/intelligence/opportunities", { cache: "no-store" }),
      ]);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Profilo non disponibile.");
      setData(body);
      if (opportunityResponse.ok) {
        const opportunityBody = await opportunityResponse.json();
        setCandidates(Array.isArray(opportunityBody.items) ? opportunityBody.items.slice(0, 3) : []);
      } else {
        setCandidates([]);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Profilo non disponibile.");
    } finally {
      setLoading(false);
    }
  }, []);

  const saveCandidate = async (candidate: OpportunityCandidate) => {
    if (savingCandidate) return;
    setSavingCandidate(candidate.key);
    setError("");
    try {
      const response = await fetch("/api/intelligence/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: candidate.key }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Non è stato possibile salvare l'opportunità.");
      setCandidates(current => current.filter(item => item.key !== candidate.key));
      setData(current => current ? { ...current, opportunities: [{ id: body.item.id, name: body.item.name, description: body.item.description, status: body.item.status, weightedScore: body.item.weightedScore, updatedAt: body.item.updatedAt }, ...current.opportunities].slice(0, 5) } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Salvataggio non riuscito.");
    } finally {
      setSavingCandidate("");
    }
  };

  useEffect(() => { void refresh(); }, [refresh]);

  if (loading && !data) return <div className="my-7 h-72 animate-pulse rounded-3xl" style={{ background: "var(--surface-soft)" }}/>;

  return <section className="my-7 overflow-hidden rounded-[28px] border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="digital-twin-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><BrainCircuit size={21}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>PERSONAL INTELLIGENCE · PROFILE MODEL</div><h3 id="digital-twin-title" className="mt-1 text-lg font-semibold">Il tuo Digital Twin</h3><p className="mt-1 max-w-2xl text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>Una fotografia strutturata di ciò che hai dichiarato, costruito e stai esplorando. Non una personalità inventata dall’AI.</p></div>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>{loading ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>
      {error && <p role="alert" className="mt-4 text-xs" style={{ color: "var(--danger,#dc6868)" }}>{error}</p>}
      {data && <>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {[
            { label: "Fatti confermati", value: data.facts.length, icon: BadgeCheck },
            { label: "Competenze", value: data.skills.length, icon: Target },
            { label: "Progetti", value: data.projects.length, icon: BriefcaseBusiness },
            { label: "Opportunità", value: data.opportunities.length, icon: Lightbulb },
            { label: "Segnali affidabili", value: data.trustedSignals.length, icon: ShieldCheck },
            { label: "Ipotesi separate", value: data.hypotheses.length, icon: Sparkles },
          ].map(item => <div key={item.label} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><item.icon size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-2xl font-semibold tabular-nums">{item.value}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{item.label}</div></div>)}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <SectionHeading icon={Compass} title="Contesto e identità dichiarata" detail="Solo informazioni confermate, con fonte disponibile" count={data.facts.length}/>
            {data.facts.length ? <div className="space-y-2">{data.facts.slice(0, 8).map(fact => <article key={fact.id} className="rounded-xl border p-3" style={{ borderColor: "var(--border)" }}><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>{fact.propertyKey.replaceAll("_", " ")}</span><span className="inline-flex items-center gap-1 text-[9px]" style={{ color: "var(--text-muted)" }}><BadgeCheck size={11}/> Confermato · {fact.confidence}%</span></div><p className="mt-1 text-xs font-medium leading-relaxed">{fact.value}</p><p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{fact.sourceTitle || fact.sourceType}{fact.lastVerifiedAt ? " · verificato " + dateLabel(fact.lastVerifiedAt) : ""}</p></article>)}</div> : <p className="rounded-xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non ci sono ancora fatti canonici confermati. Puoi confermare le informazioni dalla revisione della memoria.</p>}
          </div>

          <div>
            <SectionHeading icon={Activity} title="Competenze in evoluzione" detail="Livelli registrati e obiettivi di crescita" count={data.skills.length}/>
            {data.skills.length ? <div className="space-y-3">{data.skills.map(skill => <div key={skill.id}><div className="flex items-center justify-between gap-2 text-xs"><span className="font-medium">{skill.name}</span><span className="tabular-nums" style={{ color: "var(--text-muted)" }}>{skill.currentLevel}/5 <span className="opacity-60">· target {skill.targetLevel}/5</span></span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: Math.min(100, skill.currentLevel * 20) + "%", background: "var(--accent)" }}/></div><p className="mt-1 text-[9px]" style={{ color: "var(--text-muted)" }}>{skill.category}</p></div>)}</div> : <p className="rounded-xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Aggiungi competenze e livelli per rendere questa sezione più utile.</p>}

            <div className="mt-6"><SectionHeading icon={BriefcaseBusiness} title="Progetti e realizzazione" detail="Avanzamento registrato, senza stime automatiche" count={data.projects.length}/>
              {data.projects.length ? <div className="space-y-2">{data.projects.slice(0, 4).map(project => <article key={project.id} className="rounded-xl border p-3" style={{ borderColor: "var(--border)" }}><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold">{project.name}</p><span className="rounded-full px-2 py-1 text-[9px]" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{statusLabel[project.status] || project.status}</span></div><p className="mt-1 line-clamp-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{project.description}</p><div className="mt-2 flex items-center justify-between text-[9px]" style={{ color: "var(--text-muted)" }}><span>{project.tasks.completed}/{project.tasks.total} attività completate</span><span>{dateLabel(project.updatedAt)}</span></div></article>)}</div> : <p className="rounded-xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Nessun progetto registrato al momento.</p>}
            </div>
          </div>
        </div>

        <div className="mt-6">
          <SectionHeading icon={Sparkles} title="Possibilità che emergono dal tuo profilo" detail="Connessioni tra segnali confermati, competenze e problemi · nessun salvataggio automatico" count={candidates.length}/>
          {candidates.length ? <div className="grid gap-3 lg:grid-cols-3">{candidates.map(candidate => <article key={candidate.key} className="flex flex-col rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between gap-2"><span className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>{candidate.angle}</span><span className="text-[10px] tabular-nums" style={{ color: "var(--text-muted)" }}>{candidate.score}/100</span></div>
            <h4 className="mt-2 text-sm font-semibold leading-snug">{candidate.title}</h4>
            <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{candidate.rationale}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{candidate.evidence.map(signal => <span key={signal.id} className="rounded-lg px-2 py-1 text-[9px]" style={{ background: "var(--surface-soft)" }}>{signal.label}</span>)}</div>
            <div className="mt-3 rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="flex items-center gap-1.5 text-[10px] font-semibold"><FlaskConical size={12}/> Primo esperimento</div><p className="mt-1 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{candidate.experiment}</p></div>
            {candidate.skillGap && <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{candidate.skillGap}</p>}
            <div className="mt-auto flex items-center justify-between gap-2 pt-3"><span className="text-[9px]" style={{ color: "var(--text-muted)" }}>{candidate.evidenceStrength === "strong" ? "Connessione approvata" : "Da validare"}</span><button type="button" onClick={() => void saveCandidate(candidate)} disabled={!!savingCandidate} className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}>{savingCandidate === candidate.key ? <RefreshCw size={11} className="animate-spin"/> : <Save size={11}/>} Salva</button></div>
          </article>)}</div> : <p className="rounded-xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non ci sono ancora combinazioni sufficientemente fondate. Il radar usa solo segnali dichiarati, verificati o confermati e non inventa interessi o competenze.</p>}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div><SectionHeading icon={Lightbulb} title="Opportunità già individuate" detail="Idee salvate nel tuo spazio, non nuove previsioni" count={data.opportunities.length}/>
            {data.opportunities.length ? <div className="space-y-2">{data.opportunities.slice(0, 4).map(item => <article key={item.id} className="rounded-xl border p-3" style={{ borderColor: "var(--border)" }}><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold">{item.name}</p><span className="text-[10px] tabular-nums" style={{ color: "var(--text-muted)" }}>{item.weightedScore === null ? "—" : item.weightedScore + "/5"}</span></div><p className="mt-1 line-clamp-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{item.description}</p></article>)}</div> : <p className="rounded-xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Le opportunità salvate appariranno qui.</p>}
          </div>
          <div><SectionHeading icon={Clock3} title="Segnali da verificare" detail="Ipotesi del grafo tenute fuori dal profilo confermato" count={data.hypotheses.length}/>
            {data.hypotheses.length ? <div className="space-y-2">{data.hypotheses.map(item => <div key={item.id} className="flex items-start gap-2 rounded-xl border p-3" style={{ borderColor: "var(--border)" }}><Sparkles size={13} className="mt-0.5 shrink-0" style={{ color: "var(--text-muted)" }}/><div><p className="text-xs font-medium">{item.label}</p><p className="mt-1 text-[9px]" style={{ color: "var(--text-muted)" }}>{item.type} · ipotesi non confermata</p></div></div>)}</div> : <p className="rounded-xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Nessuna ipotesi recente da verificare.</p>}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><span className="inline-flex items-center gap-1"><ShieldCheck size={12}/> Profilo trasparente · sola lettura · nessuna chiamata AI</span><span>Aggiornato {dateLabel(data.generatedAt)}</span></div>
        <p className="mt-2 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{data.methodology}</p>
      </>}
    </div>
  </section>;
}
