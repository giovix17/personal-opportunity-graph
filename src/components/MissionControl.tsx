"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, BrainCircuit, CalendarClock, CheckCircle2, Compass, Lightbulb, Plus, RefreshCw, ShieldCheck, Sparkles, Target, Telescope, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { DecisionLearningIntelligence } from "@/components/DecisionLearningIntelligence";
import { TemporalMemoryReview } from "@/components/TemporalMemoryReview";
import { ExecutionIntelligence } from "@/components/ExecutionIntelligence";

type Decision = {
  id: string;
  title: string;
  context: string;
  options: string[];
  chosenOption: string;
  expectedOutcome: string;
  actualOutcome?: string | null;
  learning?: string | null;
  confidence: number;
  status: string;
  reviewAt?: string | null;
  reviewedAt?: string | null;
  reviewDue: boolean;
  createdAt: string;
};
type Profile = {
  completeness: number;
  totals: { nodes: number; declared: number; inferred: number; connections: number; skills: number; activeProjects: number; openOpportunities: number; openTasks: number };
  topInterests: Array<{ id: string; label: string; type: string }>;
  skillGaps: Array<{ id: string; name: string; currentLevel: number; targetLevel: number; gap: number }>;
  quality: { declaredRatio: number; hasEnoughData: boolean };
};
type NextAction = { title: string; detail?: string; reason: string; destination: string; actionLabel: string; intelligence: string };
type Radar = { title?: string; description?: string; action?: string } | null;

const inputClass = "w-full rounded-xl border px-3 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-indigo-500/20";
const inputStyle = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" };

export function MissionControl({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [nextAction, setNextAction] = useState<NextAction | null>(null);
  const [radar, setRadar] = useState<Radar>(null);
  const [radarBusy, setRadarBusy] = useState(false);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [context, setContext] = useState("");
  const [options, setOptions] = useState("");
  const [chosenOption, setChosenOption] = useState("");
  const [expectedOutcome, setExpectedOutcome] = useState("");
  const [reviewAt, setReviewAt] = useState("");
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, { outcome: string; learning: string }>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    const requests = await Promise.allSettled([
      fetch("/api/intelligence/profile", { cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()),
      fetch("/api/next-action", { cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()),
      fetch("/api/decisions", { cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()),
    ]);
    if (requests[0].status === "fulfilled") setProfile(requests[0].value.profile || null);
    if (requests[1].status === "fulfilled") setNextAction(requests[1].value);
    if (requests[2].status === "fulfilled") setDecisions(requests[2].value.items || []);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const due = useMemo(() => decisions.filter(item => item.reviewDue), [decisions]);
  const activeDecisions = useMemo(() => decisions.filter(item => item.status === "OPEN"), [decisions]);
  const signals = useMemo(() => {
    if (!profile) return [];
    const items: Array<{ title: string; detail: string; kind: string }> = [];
    if (profile.quality.declaredRatio < 60 && profile.totals.nodes > 0) items.push({ title: "Rendi più affidabile il tuo modello", detail: "Una parte rilevante della mappa è ancora inferita. Conferma o correggi gli elementi importanti.", kind: "quality" });
    if (profile.skillGaps[0]) items.push({ title: "Una competenza può sbloccare nuove possibilità", detail: profile.skillGaps[0].name + " · " + profile.skillGaps[0].currentLevel + "/5 → " + profile.skillGaps[0].targetLevel + "/5", kind: "skill" });
    if (profile.totals.openTasks > 5) items.push({ title: "Molte attività sono ancora aperte", detail: profile.totals.openTasks + " attività da riportare a una priorità sostenibile.", kind: "execution" });
    if (profile.totals.openOpportunities === 0) items.push({ title: "Il radar delle opportunità è da alimentare", detail: "Collega interessi, competenze e problemi per generare nuove possibilità.", kind: "opportunity" });
    return items.slice(0, 3);
  }, [profile]);

  const generateRadar = async () => {
    if (radarBusy) return;
    setRadarBusy(true);
    try {
      const response = await fetch("/api/radar", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Radar temporaneamente non disponibile.");
      setRadar(data.radar || null);
      if (!data.radar) toast.info("Non ci sono ancora abbastanza segnali confermati per generare una proposta.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile aggiornare il radar.");
    } finally {
      setRadarBusy(false);
    }
  };

  const createDecision = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsedOptions = options.split("\n").map(item => item.trim()).filter(Boolean);
    if (!parsedOptions.includes(chosenOption.trim())) { toast.error("La scelta deve essere una delle opzioni elencate."); return; }
    setSaving(true);
    try {
      const response = await fetch("/api/decisions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, context, options: parsedOptions, chosenOption: chosenOption.trim(), expectedOutcome, reviewAt: reviewAt ? new Date(reviewAt).toISOString() : null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito.");
      setDecisions(current => [data.item, ...current]);
      setTitle(""); setContext(""); setOptions(""); setChosenOption(""); setExpectedOutcome(""); setReviewAt(""); setShowForm(false);
      toast.success("Decisione registrata. Potrai confrontare l'esito con le tue aspettative.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile registrare la decisione.");
    } finally { setSaving(false); }
  };

  const reviewDecision = async (item: Decision) => {
    const draft = reviewDrafts[item.id];
    if (!draft?.outcome?.trim() || !draft?.learning?.trim()) { toast.error("Inserisci sia l'esito sia ciò che hai imparato."); return; }
    setReviewing(item.id);
    try {
      const response = await fetch("/api/decisions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, actualOutcome: draft.outcome, learning: draft.learning }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Revisione non riuscita.");
      setDecisions(current => current.map(decision => decision.id === item.id ? { ...data.item, reviewDue: false } : decision));
      toast.success("Revisione salvata: una nuova esperienza entra nel tuo modello decisionale.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile salvare la revisione.");
    } finally { setReviewing(""); }
  };

  if (loading) return <div className="space-y-4"><div className="h-48 animate-pulse rounded-3xl" style={{ background: "var(--surface-soft)" }}/><div className="h-64 animate-pulse rounded-3xl" style={{ background: "var(--surface-soft)" }}/></div>;

  const metrics = [
    { label: "Segnali personali", value: profile?.totals.nodes ?? 0, icon: BrainCircuit },
    { label: "Connessioni", value: profile?.totals.connections ?? 0, icon: Activity },
    { label: "Competenze", value: profile?.totals.skills ?? 0, icon: Target },
    { label: "Decisioni aperte", value: activeDecisions.length, icon: Compass },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-enter">
      <section className="relative overflow-hidden rounded-[28px] border p-6 md:p-8" style={{ borderColor: "rgba(129,140,248,.24)", background: "radial-gradient(ellipse at 82% 10%,rgba(99,102,241,.28),transparent 35%),linear-gradient(125deg,#101326,#191b38 58%,#111827)", boxShadow: "0 24px 70px rgba(30,41,90,.18)" }}>
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full border border-indigo-300/20 shadow-[0_0_0_24px_rgba(129,140,248,.035),0_0_0_52px_rgba(129,140,248,.025)]"/>
        <div className="relative grid gap-7 lg:grid-cols-[1.25fr_.75fr] lg:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.16em] text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300"/> Personal operating system</div>
            <h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight text-white md:text-4xl">Dai segnali alle decisioni. Dalle decisioni ai risultati.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">Un centro di controllo che collega il tuo profilo, le opportunità, le priorità e ciò che impari dalle scelte reali. Le inferenze restano distinguibili dai fatti che hai confermato.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => onNavigate("graph")} className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-950 hover:bg-white"><Compass size={15}/> Esplora la mappa</button>
              <button onClick={() => onNavigate("work")} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-semibold text-white hover:bg-white/15"><Target size={15}/> Apri il planner</button>
              <button onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3 py-3 text-xs text-slate-200 hover:bg-white/10"><RefreshCw size={14}/> Aggiorna</button>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[.06] p-5 backdrop-blur">
            <div className="flex items-center justify-between text-xs text-slate-300"><span>Modello personale</span><ShieldCheck size={16} className="text-emerald-300"/></div>
            <div className="mt-3 flex items-end gap-2"><span className="text-5xl font-semibold tracking-tight text-white tabular-nums">{profile?.completeness ?? 0}%</span><span className="pb-1 text-xs text-slate-400">copertura dei dati</span></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-cyan-300" style={{ width: (profile?.completeness ?? 0) + "%" }}/></div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div><div className="text-xl font-semibold text-white">{profile?.totals.declared ?? 0}</div><div className="text-slate-400">Confermati</div></div><div><div className="text-xl font-semibold text-white">{profile?.totals.inferred ?? 0}</div><div className="text-slate-400">Da verificare</div></div></div>
            <p className="mt-4 text-[10px] leading-relaxed text-slate-400">La copertura misura la presenza di informazioni, non la completezza della tua identità né una valutazione della persona.</p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }) => <article key={label} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--card)" }}><div className="flex items-center justify-between gap-2"><span className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</span><Icon size={16} style={{ color: "var(--accent)" }}/></div><div className="mt-2 text-3xl font-semibold tabular-nums">{value}</div></article>)}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
        <article className="rounded-3xl border p-5 md:p-6" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <div className="flex items-center gap-2"><div className="rounded-xl p-2" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Target size={17}/></div><div><h3 className="text-sm font-semibold">La prossima mossa</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Una priorità ricavata dagli elementi già presenti</p></div></div>
          {nextAction ? <div className="mt-5 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}><div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>Focus consigliato</div><h4 className="mt-2 text-lg font-semibold">{nextAction.title}</h4><p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{nextAction.reason}</p>{nextAction.detail && <p className="mt-2 text-xs">{nextAction.detail}</p>}<button onClick={() => onNavigate(nextAction.destination)} className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white" style={{ background: "var(--accent)" }}>{nextAction.actionLabel}<ArrowRight size={14}/></button></div> : <p className="mt-5 text-xs" style={{ color: "var(--text-muted)" }}>Aggiungi un progetto, un'attività o un'opportunità per ricevere una prossima azione.</p>}
        </article>
        <article className="rounded-3xl border p-5 md:p-6" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <div className="flex items-center gap-2"><div className="rounded-xl p-2" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Telescope size={17}/></div><div><h3 className="text-sm font-semibold">Opportunity radar</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Possibilità collegate a segnali confermati</p></div></div>
          {radar ? <div className="mt-5 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}>
            <h4 className="text-base font-semibold">{radar.title || "Segnale da esplorare"}</h4>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{radar.description}</p>
            <p className="mt-3 text-xs"><strong>Primo esperimento:</strong> {radar.action}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button onClick={generateRadar} disabled={radarBusy} className="text-xs font-semibold disabled:opacity-50" style={{ color: "var(--accent)" }}>{radarBusy ? "Generazione…" : "Aggiorna radar"}</button>
              <button onClick={() => onNavigate("opportunities")} className="text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri opportunità <ArrowRight size={13} className="inline"/></button>
            </div>
          </div> : <div className="mt-5 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>Il radar AI non viene eseguito automaticamente quando apri Mission Control. Avvialo soltanto quando vuoi consumare una richiesta del provider gratuito configurato.</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button onClick={generateRadar} disabled={radarBusy} className="text-xs font-semibold disabled:opacity-50" style={{ color: "var(--accent)" }}>{radarBusy ? "Generazione…" : "Genera radar"}</button>
              <button onClick={() => onNavigate("opportunities")} className="text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri opportunità <ArrowRight size={13} className="inline"/></button>
            </div>
          </div>}
        </article>
      </section>

      <section className="grid gap-4 xl:grid-cols-[.9fr_1.1fr]">
        <article className="rounded-3xl border p-5 md:p-6" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <div className="flex items-center gap-2"><div className="rounded-xl p-2" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Sparkles size={17}/></div><div><h3 className="text-sm font-semibold">Segnali da non ignorare</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Regole trasparenti basate sui tuoi dati</p></div></div>
          <div className="mt-4 space-y-3">{signals.length ? signals.map((signal, index) => <div key={signal.kind} className="flex gap-3 rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold" style={{ background: "var(--card)", color: "var(--accent)" }}>{index + 1}</span><div><p className="text-xs font-semibold">{signal.title}</p><p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{signal.detail}</p></div></div>) : <p className="text-xs" style={{ color: "var(--text-muted)" }}>Non ci sono ancora segnali sufficienti. Aggiungi e conferma alcuni elementi del tuo profilo.</p>}</div>
          {!!profile?.topInterests.length && <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--border)" }}><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Interessi confermati</p><div className="flex flex-wrap gap-2">{profile.topInterests.slice(0, 6).map(item => <span key={item.id} className="rounded-full border px-2.5 py-1 text-[10px]" style={{ borderColor: "var(--border)" }}>{item.label}</span>)}</div></div>}
        </article>

        <article className="rounded-3xl border p-5 md:p-6" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><div className="rounded-xl p-2" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><BrainCircuit size={17}/></div><div><h3 className="text-sm font-semibold">Decision intelligence</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Impara dalle scelte, non soltanto dalle intenzioni</p></div></div><button onClick={() => setShowForm(value => !value)} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border)" }}><Plus size={13}/>{showForm ? "Chiudi" : "Registra decisione"}</button></div>
          {due.length > 0 && <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-xs"><strong>{due.length} decisioni da rivedere.</strong> Confronta ciò che ti aspettavi con ciò che è accaduto.</div>}
          {showForm && <form onSubmit={createDecision} className="mt-4 space-y-3 rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}>
            <label className="block text-xs font-semibold">Decisione<input required minLength={3} maxLength={140} value={title} onChange={e => setTitle(e.target.value)} className={inputClass + " mt-1"} style={inputStyle} placeholder="Es. Dedicare 6 settimane a un nuovo progetto"/></label>
            <label className="block text-xs font-semibold">Contesto e motivazione<textarea required minLength={12} maxLength={3000} value={context} onChange={e => setContext(e.target.value)} className={inputClass + " mt-1"} style={inputStyle} rows={2} placeholder="Quale problema o opportunità stai affrontando?"/></label>
            <label className="block text-xs font-semibold">Opzioni considerate (una per riga)<textarea required value={options} onChange={e => setOptions(e.target.value)} className={inputClass + " mt-1"} style={inputStyle} rows={3} placeholder={"Opzione A\nOpzione B\nOpzione C"}/></label>
            <label className="block text-xs font-semibold">Scelta effettuata<input required value={chosenOption} onChange={e => setChosenOption(e.target.value)} className={inputClass + " mt-1"} style={inputStyle} placeholder="Copia una delle opzioni"/></label>
            <label className="block text-xs font-semibold">Risultato atteso<textarea required minLength={8} value={expectedOutcome} onChange={e => setExpectedOutcome(e.target.value)} className={inputClass + " mt-1"} style={inputStyle} rows={2} placeholder="Che cosa ti aspetti che succeda?"/></label>
            <label className="block text-xs font-semibold">Quando vuoi rivedere la decisione<input type="date" value={reviewAt} onChange={e => setReviewAt(e.target.value)} className={inputClass + " mt-1"} style={inputStyle}/></label>
            <div className="flex justify-end"><button type="submit" disabled={saving} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{saving ? "Salvataggio…" : "Salva nel registro decisionale"}</button></div>
          </form>}
          <div className="mt-4 space-y-3">
            {decisions.length ? decisions.slice(0, 5).map(item => <div key={item.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
              <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-xs font-semibold">{item.title}</h4><span className="rounded-full px-2 py-1 text-[9px] font-semibold" style={{ background: item.status === "REVIEWED" ? "rgba(16,185,129,.1)" : item.reviewDue ? "rgba(245,158,11,.12)" : "var(--surface-soft)", color: item.status === "REVIEWED" ? "#10b981" : item.reviewDue ? "#d97706" : "var(--text-muted)" }}>{item.status === "REVIEWED" ? "Rivista" : item.reviewDue ? "Da rivedere" : "Aperta"}</span></div>
              <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.context}</p>
              <p className="mt-2 text-[11px]"><strong>Scelta:</strong> {item.chosenOption}</p>
              <p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}><strong>Atteso:</strong> {item.expectedOutcome}</p>
              {item.status === "REVIEWED" && <div className="mt-3 rounded-xl p-3 text-[11px]" style={{ background: "var(--surface-soft)" }}><p><strong>Esito:</strong> {item.actualOutcome}</p><p className="mt-1"><strong>Apprendimento:</strong> {item.learning}</p></div>}
              {item.reviewDue && <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: "var(--border)" }}><label className="block text-[11px] font-semibold">Che cosa è successo?<textarea value={reviewDrafts[item.id]?.outcome || ""} onChange={e => setReviewDrafts(current => ({ ...current, [item.id]: { outcome: e.target.value, learning: current[item.id]?.learning || "" } }))} className={inputClass + " mt-1"} style={inputStyle} rows={2}/></label><label className="block text-[11px] font-semibold">Che cosa hai imparato?<textarea value={reviewDrafts[item.id]?.learning || ""} onChange={e => setReviewDrafts(current => ({ ...current, [item.id]: { outcome: current[item.id]?.outcome || "", learning: e.target.value } }))} className={inputClass + " mt-1"} style={inputStyle} rows={2}/></label><button onClick={() => void reviewDecision(item)} disabled={reviewing === item.id} className="rounded-xl px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{reviewing === item.id ? "Salvataggio…" : "Completa revisione"}</button></div>}
            </div>) : <div className="rounded-2xl p-5 text-center" style={{ background: "var(--surface-soft)" }}><CalendarClock size={20} className="mx-auto" style={{ color: "var(--text-muted)" }}/><p className="mt-2 text-xs font-medium">Il tuo registro decisionale è pronto.</p><p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>Registra una scelta importante e torna a rivederla quando conoscerai il risultato.</p></div>}
          </div>
        </article>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {[{ icon: Lightbulb, title: "Opportunity Engine", detail: "Individua possibilità combinando interessi, competenze e problemi reali.", target: "opportunities" }, { icon: TrendingUp, title: "Skill Intelligence", detail: "Trasforma i gap di competenza in percorsi di apprendimento concreti.", target: "growth" }, { icon: CheckCircle2, title: "Execution Planner", detail: "Converti la prossima priorità in blocchi di lavoro realistici.", target: "work" }].map(item => <button key={item.title} onClick={() => onNavigate(item.target)} className="rounded-2xl border p-4 text-left transition hover:-translate-y-0.5" style={{ borderColor: "var(--border)", background: "var(--card)" }}><item.icon size={18} style={{ color: "var(--accent)" }}/><h4 className="mt-3 text-sm font-semibold">{item.title}</h4><p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.detail}</p><span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold" style={{ color: "var(--accent)" }}>Apri modulo <ArrowRight size={12}/></span></button>)}
      </section>
      <section className="space-y-5">
        <ExecutionIntelligence onNavigate={onNavigate}/>
        <DecisionLearningIntelligence onNavigate={onNavigate}/>
        <div className="rounded-3xl border p-5 md:p-6" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <div className="mb-4"><h3 className="text-sm font-semibold">Memoria temporale e provenienza</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Verifica le informazioni proposte, risolvi le contraddizioni e riconferma i fatti nel tempo.</p></div>
          <TemporalMemoryReview/>
        </div>
      </section>
      <p className="text-center text-[10px]" style={{ color: "var(--text-muted)" }}>Le raccomandazioni sono supporti decisionali basati sui dati disponibili: verifica sempre che rappresentino davvero le tue priorità.</p>
    </div>
  );
}
