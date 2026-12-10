"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, Camera, CheckCircle2, Clock3, RefreshCw, TrendingUp } from "lucide-react";
import { toast } from "sonner";

type Snapshot = { id: string; nodes: number; projects: number; opportunities: number; createdAt: string };
type EventItem = { id: string; eventType: string; actor: string; occurredAt: string };
type ReviewItem = { id: string; title: string; reviewedAt: string | null; confidence: number };
type EvolutionData = {
  current: { nodes: number; projects: number; opportunities: number };
  latestSnapshot: Snapshot | null;
  delta: { nodes: number; projects: number; opportunities: number } | null;
  snapshots: Snapshot[];
  activity: { memoryEvents30d: number; decisionReviews30d: number; eventTypes: Array<{ type: string; count: number }>; recentEvents: EventItem[]; recentDecisionReviews: ReviewItem[] };
  decisionAnalytics: { reviewedLast90Days: number; learningCaptured: number; learningCaptureRate: number; averageDeclaredConfidence: number | null; openDecisions: number; overdueDecisions: number };
  generatedAt: string;
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}
function deltaLabel(value: number | undefined) {
  if (value === undefined) return "Nessun confronto";
  if (value === 0) return "Invariato";
  return (value > 0 ? "+" : "") + value.toLocaleString("it-IT") + " dall'ultimo punto";
}

export function EvolutionTracker() {
  const [data, setData] = useState<EvolutionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/intelligence/evolution", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tracker non disponibile.");
      setData(result as EvolutionData);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Non è stato possibile caricare i progressi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function capture() {
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/intelligence/evolution", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Registrazione non riuscita.");
      toast.success(result.alreadyCapturedToday ? "Hai già registrato il punto di progresso di oggi." : "Punto di progresso registrato.");
      await load();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Non è stato possibile registrare il progresso.");
    } finally {
      setSaving(false);
    }
  }

  const metrics = [
    { key: "nodes" as const, label: "Nodi della conoscenza", value: data?.current.nodes ?? 0, delta: data?.delta?.nodes, description: "Interessi, conoscenze e idee" },
    { key: "projects" as const, label: "Progetti", value: data?.current.projects ?? 0, delta: data?.delta?.projects, description: "Iniziative registrate nel sistema" },
    { key: "opportunities" as const, label: "Opportunità", value: data?.current.opportunities ?? 0, delta: data?.delta?.opportunities, description: "Possibilità presenti nel radar" },
  ];
  const recentActivity = [
    ...(data?.activity.recentEvents || []).map(item => ({ id: "event-" + item.id, label: item.eventType.replace(/_/g, " ").toLowerCase(), date: item.occurredAt, detail: "Evento della memoria" })),
    ...(data?.activity.recentDecisionReviews || []).filter(item => item.reviewedAt).map(item => ({ id: "decision-" + item.id, label: item.title, date: item.reviewedAt!, detail: "Decisione revisionata" })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6);

  return <section className="overflow-hidden rounded-3xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-labelledby="evolution-tracker-title">
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><TrendingUp size={19}/></span>
          <div><div className="text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}>PERSONAL EVOLUTION</div><h3 id="evolution-tracker-title" className="mt-1 text-lg font-semibold">La tua evoluzione nel tempo</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Progressi osservabili, cambiamenti e decisioni trasformate in apprendimento.</p></div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><RefreshCw size={13} className={loading ? "animate-spin" : ""}/>Aggiorna</button>
          <button type="button" onClick={() => void capture()} disabled={saving || loading} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><Camera size={13}/>{saving ? "Registro…" : "Registra progresso"}</button>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{error}</p>}
      {loading && !data && <div className="mt-5 h-44 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }}/>}
      {data && <>
        <div className="mt-5 grid gap-2 md:grid-cols-3">
          {metrics.map(metric => <article key={metric.key} className="rounded-2xl p-4" style={{ background: "var(--surface-soft)" }}>
            <div className="text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>{metric.label}</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">{metric.value.toLocaleString("it-IT")}</div>
            <div className="mt-1 flex items-center gap-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{metric.delta === undefined ? <Clock3 size={11}/> : metric.delta > 0 ? <ArrowUpRight size={11}/> : metric.delta < 0 ? <ArrowDownRight size={11}/> : <CheckCircle2 size={11}/>}<span>{deltaLabel(metric.delta)}</span></div>
            <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{metric.description}</p>
          </article>)}
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
          <div className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Cronologia dei punti di progresso</h4><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{data.snapshots.length} registrazioni</span></div>
            {data.snapshots.length ? <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: "var(--border)" }}>
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead><tr style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><th className="px-3 py-2 font-medium">Data</th><th className="px-3 py-2 text-right font-medium">Nodi</th><th className="px-3 py-2 text-right font-medium">Progetti</th><th className="px-3 py-2 text-right font-medium">Opportunità</th></tr></thead>
                <tbody>{data.snapshots.slice().reverse().map(snapshot => <tr key={snapshot.id} className="border-t" style={{ borderColor: "var(--border)" }}><td className="px-3 py-2">{dateLabel(snapshot.createdAt)}</td><td className="px-3 py-2 text-right tabular-nums">{snapshot.nodes}</td><td className="px-3 py-2 text-right tabular-nums">{snapshot.projects}</td><td className="px-3 py-2 text-right tabular-nums">{snapshot.opportunities}</td></tr>)}</tbody>
              </table>
            </div> : <div className="rounded-2xl p-4 text-xs leading-relaxed" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non hai ancora registrato uno storico. Salva il primo punto oggi: da quel momento potrai confrontare i cambiamenti del tuo ecosistema nel tempo.</div>}
            {data.latestSnapshot && <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>Ultimo confronto: {dateLabel(data.latestSnapshot.createdAt)}. Le variazioni sono calcolate rispetto a questo punto.</p>}
          </div>

          <div>
            <div className="mb-3 flex items-center gap-2"><Activity size={15} style={{ color: "var(--accent)" }}/><h4 className="text-sm font-semibold">Attività degli ultimi 30 giorni</h4></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="text-xl font-semibold tabular-nums">{data.activity.memoryEvents30d}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Eventi memoria</div></div>
              <div className="rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="text-xl font-semibold tabular-nums">{data.activity.decisionReviews30d}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Decisioni revisionate</div></div>
            </div>
            {recentActivity.length ? <div className="mt-3 space-y-2">{recentActivity.map(item => <div key={item.id} className="flex items-start justify-between gap-3 border-b pb-2" style={{ borderColor: "var(--border)" }}><div className="min-w-0"><div className="truncate text-xs font-medium">{item.label}</div><div className="mt-0.5 text-[10px]" style={{ color: "var(--text-muted)" }}>{item.detail}</div></div><time className="shrink-0 text-[10px]" style={{ color: "var(--text-muted)" }}>{dateLabel(item.date)}</time></div>)}</div> : <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}>Nessuna attività registrata in questo intervallo.</p>}
            <div className="mt-4 rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}>
              <div className="mb-3 flex items-center justify-between gap-2"><h5 className="text-xs font-semibold">Qualità del ciclo decisionale</h5><span className="text-[9px] tracking-wider" style={{ color: "var(--text-muted)" }}>90 GIORNI</span></div>
              <div className="grid grid-cols-2 gap-3">
                <div><div className="text-lg font-semibold tabular-nums">{data.decisionAnalytics.learningCaptureRate}%</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Revisioni con apprendimento registrato</div><div className="mt-1 text-[9px]" style={{ color: "var(--text-muted)" }}>{data.decisionAnalytics.learningCaptured}/{data.decisionAnalytics.reviewedLast90Days} revisioni</div></div>
                <div><div className="text-lg font-semibold tabular-nums">{data.decisionAnalytics.averageDeclaredConfidence ?? "—"}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Fiducia media dichiarata (1–5)</div></div>
                <div><div className="text-lg font-semibold tabular-nums">{data.decisionAnalytics.openDecisions}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Decisioni aperte</div></div>
                <div><div className="text-lg font-semibold tabular-nums">{data.decisionAnalytics.overdueDecisions}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>Revisioni scadute</div></div>
              </div>
              <p className="mt-3 text-[9px] leading-relaxed" style={{ color: "var(--text-muted)" }}>La fiducia è quella dichiarata al momento della scelta: non rappresenta una misura automatica di accuratezza.</p>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-start gap-2 border-t pt-3 text-[10px] leading-relaxed" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><CheckCircle2 size={13} className="mt-0.5 shrink-0"/>Storico trasparente: i confronti misurano nodi, progetti e opportunità salvati manualmente. Eventi di memoria e revisioni decisionali sono attività effettivamente registrate. Non vengono inventati trend per competenze o task senza uno storico.</div>
      </>}
    </div>
  </section>;
}
