"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, ArrowRight, BrainCircuit, CheckCircle2, CircleAlert, Compass, FolderKanban, Lightbulb, RefreshCw, Target, TrendingUp } from "lucide-react";

type FocusItem = { id: string; kind: "DECISION" | "TASK" | "PROJECT"; title: string; detail: string; reason: string; destination: "mission" | "work"; ageDays: number | null };
type FocusData = { counts: { dueDecisionReviews: number; longOpenTasks: number; projectsWithoutTasks: number; totalSuggestions: number }; recommendations: FocusItem[]; coverage: { truncated?: { projects: boolean; tasks: boolean; decisions: boolean } } };
type PortfolioData = { totals: { activeProjects: number; completedProjects: number; openTasks: number; completedTasks: number; projectsReadyToExecute: number; projectsNeedingFirstTask: number; projectsToReview: number }; coverage?: { truncated?: { projects: boolean; tasks: boolean } } };
type Opportunity = { key: string; title: string; angle: string; rationale: string; experiment: string; score: number; evidenceStrength: "strong" | "moderate" };
type OpportunityData = { items: Opportunity[]; meta?: { confirmedSignals: number; approvedConnections: number } };
type GrowthData = { summary: { skillsTracked: number; skillsWithGap: number; skillsLinkedToProjects: number; skillsLinkedToOpportunities: number } };
type CockpitData = { focus?: FocusData; portfolio?: PortfolioData; opportunities?: OpportunityData; growth?: GrowthData; refreshedAt: string };

const kindLabels = { DECISION: "DECISIONE DA RIVEDERE", TASK: "ATTIVITÀ FERMA", PROJECT: "PROGETTO DA ATTIVARE" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isFocusData(value: unknown): value is FocusData {
  if (!isRecord(value) || !isRecord(value.counts) || !Array.isArray(value.recommendations) || !isRecord(value.coverage)) return false;
  const counts = value.counts;
  const coverage = value.coverage;
  const truncated = coverage.truncated;
  const coverageValid = truncated === undefined ||
    (isRecord(truncated) && ["projects", "tasks", "decisions"].every(key => typeof truncated[key] === "boolean"));
  return coverageValid &&
    ["dueDecisionReviews", "longOpenTasks", "projectsWithoutTasks", "totalSuggestions"].every(key => isNumber(counts[key])) &&
    value.recommendations.every(item => isRecord(item) &&
      typeof item.id === "string" &&
      ["DECISION", "TASK", "PROJECT"].includes(String(item.kind)) &&
      typeof item.title === "string" &&
      typeof item.detail === "string" &&
      typeof item.reason === "string" &&
      (item.destination === "mission" || item.destination === "work") &&
      (item.ageDays === null || isNumber(item.ageDays)));
}

function isPortfolioData(value: unknown): value is PortfolioData {
  if (!isRecord(value) || !isRecord(value.totals)) return false;
  const totals = value.totals;
  const coverage = value.coverage;
  const truncated = isRecord(coverage) ? coverage.truncated : undefined;
  const coverageValid = coverage === undefined ||
    (isRecord(coverage) && (truncated === undefined ||
      (isRecord(truncated) && ["projects", "tasks"].every(key => typeof truncated[key] === "boolean"))));
  return coverageValid && ["activeProjects", "completedProjects", "openTasks", "completedTasks", "projectsReadyToExecute", "projectsNeedingFirstTask", "projectsToReview"]
    .every(key => isNumber(totals[key]));
}

function isOpportunityData(value: unknown): value is OpportunityData {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(item =>
    isRecord(item) &&
    typeof item.key === "string" &&
    typeof item.title === "string" &&
    typeof item.angle === "string" &&
    typeof item.rationale === "string" &&
    typeof item.experiment === "string" &&
    isNumber(item.score) &&
    (item.evidenceStrength === "strong" || item.evidenceStrength === "moderate")
  );
}

function isGrowthData(value: unknown): value is GrowthData {
  if (!isRecord(value) || !isRecord(value.summary)) return false;
  const summary = value.summary;
  return ["skillsTracked", "skillsWithGap", "skillsLinkedToProjects", "skillsLinkedToOpportunities"]
    .every(key => isNumber(summary[key]));
}

async function readJson<T>(path: string, signal: AbortSignal, validate: (value: unknown) => value is T): Promise<T> {
  const response = await fetch(path, { cache: "no-store", signal });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = isRecord(result) && typeof result.error === "string"
      ? result.error
      : "Un dato non è disponibile.";
    throw new Error(message);
  }
  if (!validate(result)) throw new Error("La risposta del servizio non ha il formato atteso.");
  return result;
}

export function ExecutionCockpit({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [data, setData] = useState<CockpitData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const activeRequest = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      readJson("/api/intelligence/execution-focus", controller.signal, isFocusData),
      readJson("/api/intelligence/portfolio", controller.signal, isPortfolioData),
      readJson("/api/intelligence/opportunities", controller.signal, isOpportunityData),
      readJson("/api/growth/roadmap", controller.signal, isGrowthData),
    ]);
    if (controller.signal.aborted) return;
    const [focus, portfolio, opportunities, growth] = results;
    const sources = [
      { label: "priorità", result: focus },
      { label: "portafoglio", result: portfolio },
      { label: "opportunità", result: opportunities },
      { label: "competenze", result: growth },
    ];
    const available = sources.filter(source => source.result.status === "fulfilled").length;
    const unavailable = sources.filter(source => source.result.status === "rejected").map(source => source.label);

    if (available === 0) {
      setData(null);
      setError("Non è stato possibile recuperare i dati operativi. Nessuna fonte è disponibile: riprova tra poco.");
      setLoading(false);
      if (activeRequest.current === controller) activeRequest.current = null;
      return;
    }

    setData({
      ...(focus.status === "fulfilled" ? { focus: focus.value } : {}),
      ...(portfolio.status === "fulfilled" ? { portfolio: portfolio.value } : {}),
      ...(opportunities.status === "fulfilled" ? { opportunities: opportunities.value } : {}),
      ...(growth.status === "fulfilled" ? { growth: growth.value } : {}),
      refreshedAt: new Date().toISOString(),
    });
    setError(unavailable.length ? `Alcune fonti non sono disponibili: verifica le informazioni prima di usarle. Dati parziali: ${unavailable.join(", ")}. Le altre sezioni restano utilizzabili.` : "");
    setLoading(false);
    if (activeRequest.current === controller) activeRequest.current = null;
  }, []);

  useEffect(() => {
    void refresh();
    return () => activeRequest.current?.abort();
  }, [refresh]);

  const totals = data?.portfolio?.totals;
  const totalTasks = totals ? totals.openTasks + totals.completedTasks : 0;
  const completion = totalTasks ? Math.round((totals!.completedTasks / totalTasks) * 100) : 0;
  const bestOpportunity = data?.opportunities?.items[0];
  const incompleteCoverage = Boolean(
    data?.focus?.coverage.truncated?.projects || data?.focus?.coverage.truncated?.tasks || data?.focus?.coverage.truncated?.decisions ||
    data?.portfolio?.coverage?.truncated?.projects || data?.portfolio?.coverage?.truncated?.tasks
  );

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="execution-cockpit-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><BrainCircuit size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>PERSONAL EXECUTION SYSTEM</div><h3 id="execution-cockpit-title" className="mt-1 text-lg font-semibold">Il cockpit delle tue priorità</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Progetti, decisioni, competenze e opportunità letti insieme.</p></div>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>{loading ? "Aggiornamento…" : "Aggiorna"}</button>
      </div>

      {error && <p role="status" aria-live="polite" className="mt-4 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{error}</p>}
      {loading && !data && <div className="mt-5 h-44 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
          <div className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><FolderKanban size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums">{totals?.activeProjects ?? "—"}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Progetti attivi</div></div>
          <div className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><Activity size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums">{totals?.openTasks ?? "—"}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Attività aperte</div></div>
          <div className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><CircleAlert size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums">{data.focus?.counts.dueDecisionReviews ?? "—"}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Decisioni da rivedere</div></div>
          <div className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><Compass size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums">{data.growth?.summary.skillsWithGap ?? "—"}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Competenze con gap</div></div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
          <div className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">La coda delle cose da sbloccare</h4><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{data.focus ? `${data.focus.counts.totalSuggestions} segnali` : "Fonte non disponibile"}</span></div>
            {data.focus ? data.focus.recommendations.length ? <div className="space-y-2">{data.focus.recommendations.slice(0, 3).map((item, index) => <article key={item.kind + item.id} className="rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}><div className="mb-1 text-[9px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}>{String(index + 1).padStart(2, "0")} · {kindLabels[item.kind]}</div><h5 className="text-sm font-semibold">{item.title}</h5><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{item.detail}</p><p className="mt-2 text-xs leading-relaxed">{item.reason}</p><button type="button" onClick={() => onNavigate("work")} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri area di lavoro <ArrowRight size={13}/></button></article>)}</div> : <div className="rounded-2xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><CheckCircle2 size={16} className="mb-2" style={{ color: "var(--accent)" }}/>Nessun elemento in stallo secondo i criteri attuali. Puoi scegliere una priorità nuova.</div> : <div className="rounded-2xl p-4 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>I suggerimenti sulle priorità non sono disponibili in questo aggiornamento.</div>}
          </div>

          <div className="space-y-3">
            {data.portfolio ? <article className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}>AVANZAMENTO PORTAFOGLIO</span><TrendingUp size={15} style={{ color: "var(--accent)" }}/></div>
              <div className="mt-3 flex items-end justify-between gap-2"><strong className="text-2xl tabular-nums">{totalTasks ? `${completion}%` : "—"}</strong><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{totals?.completedTasks ?? 0}/{totalTasks} attività completate</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full" style={{ width: completion + "%", background: "var(--accent)" }}/></div>
              <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{totals?.projectsNeedingFirstTask ?? 0} progetti senza primo passo · {totals?.projectsToReview ?? 0} da verificare</p>
              <button type="button" onClick={() => onNavigate("work")} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri progetti <ArrowRight size={13}/></button>
            </article> : <article className="rounded-2xl border p-4 text-xs" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>Dati del portafoglio non disponibili in questo aggiornamento.</article>}

            {bestOpportunity ? <article className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}><div className="flex items-center gap-2 text-[10px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Lightbulb size={14}/> OPPORTUNITÀ DA VALIDARE</div><h4 className="mt-2 text-sm font-semibold">{bestOpportunity.title}</h4><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{bestOpportunity.angle} · evidenza {bestOpportunity.evidenceStrength === "strong" ? "forte" : "moderata"}</p><p className="mt-2 text-xs leading-relaxed">{bestOpportunity.experiment}</p><button type="button" onClick={() => onNavigate("opportunities")} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--accent)" }}>Esplora opportunità <ArrowRight size={13}/></button></article> : data.opportunities ? <article className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}><div className="flex items-center gap-2 text-[10px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Lightbulb size={14}/> OPPORTUNITY RADAR</div><p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>Servono più segnali confermati e connessioni approvate per formulare nuove ipotesi.</p><button type="button" onClick={() => onNavigate("opportunities")} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri radar <ArrowRight size={13}/></button></article> : <article className="rounded-2xl border p-4 text-xs" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>Il radar delle opportunità non è disponibile in questo aggiornamento.</article>}

            {data.growth ? <article className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}><div className="flex items-center gap-2 text-[10px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Target size={14}/> SVILUPPO MIRATO</div><p className="mt-2 text-xs">{data.growth.summary.skillsWithGap} competenze hanno un divario rispetto al livello che hai indicato come obiettivo.</p><button type="button" onClick={() => onNavigate("growth")} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--accent)" }}>Apri roadmap competenze <ArrowRight size={13}/></button></article> : <article className="rounded-2xl border p-4 text-xs" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>La roadmap delle competenze non è disponibile in questo aggiornamento.</article>}
          </div>
        </div>

        {incompleteCoverage && <p className="mt-4 flex items-start gap-2 text-[10px]" style={{ color: "var(--text-muted)" }}><CircleAlert size={13} className="shrink-0"/>Alcune raccolte superano il limite di analisi: conteggi e suggerimenti potrebbero essere parziali.</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><span>Sola lettura · criteri deterministici · nessuna scrittura automatica</span><span>Aggiornato {new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.refreshedAt))}</span></div>
      </>}
    </div>
  </section>;
}
