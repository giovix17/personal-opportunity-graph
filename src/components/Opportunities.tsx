"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Sparkles, ArrowRight, Target, ShieldAlert, Lightbulb } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "sonner";

const OpportunityIntelligencePanel = dynamic(() => import("@/components/OpportunityIntelligence").then(m => m.OpportunityIntelligence), { ssr: false });

export function Opportunities() {
  const [items, setItems] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [swotData, setSwotData] = useState<any>(null);
  const [loadingSwot, setLoadingSwot] = useState(false);
  const [validationData, setValidationData] = useState<any>(null);
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const validationRequestRef = useRef(0);
  const swotRequestRef = useRef(0);

  const load = async () => {
    try {
      const r = await fetch("/api/opportunities", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Opportunità non disponibili.");
      setItems(Array.isArray(d.items) ? d.items : []);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore nel caricamento."); }
  };
  useEffect(() => { load(); }, []);

  const generate = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/opportunities", { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Generazione non riuscita.");
      if (d.items?.length) toast.success(`${d.items.length} nuove opportunità create.`);
      else toast.info(d.message || "Non sono emerse nuove opportunità.");
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore nella generazione."); }
    finally { setBusy(false); }
  };

  const convert = async (id: string) => {
    if (convertingId) return;
    setConvertingId(id);
    try {
      const response = await fetch("/api/opportunities/convert", { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ opportunityId: id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Conversione non riuscita.");
      toast.success(`Progetto creato con ${data.tasksCreated || 0} attività iniziali.`);
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante la conversione."); }
    finally { setConvertingId(null); }
  };

  const validateOpportunity = async (opportunityId: string) => {
    const requestId = ++validationRequestRef.current;
    setValidatingId(opportunityId);
    setValidationData(null);
    try {
      const response = await fetch("/api/opportunities/validate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ opportunityId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Validazione non riuscita.");
      if (requestId === validationRequestRef.current) setValidationData(data.validation);
    } catch (error) {
      if (requestId === validationRequestRef.current) toast.error(error instanceof Error ? error.message : "Errore durante la validazione.");
    } finally {
      if (requestId === validationRequestRef.current) setValidatingId(null);
    }
  };

  const closeValidation = () => {
    validationRequestRef.current += 1;
    setValidatingId(null);
    setValidationData(null);
  };

  const analyzeSWOT = async (idea: string) => {
    const requestId = ++swotRequestRef.current;
    setLoadingSwot(true); setSwotData(null);
    try {
      const r = await fetch("/api/opportunities/swot", { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ idea }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Analisi SWOT non riuscita.");
      if (requestId === swotRequestRef.current) setSwotData(d.swot);
    } catch (error) {
      if (requestId === swotRequestRef.current) toast.error(error instanceof Error ? error.message : "Errore nell'analisi SWOT.");
    } finally {
      if (requestId === swotRequestRef.current) setLoadingSwot(false);
    }
  };

  const closeSwot = () => {
    swotRequestRef.current += 1;
    setLoadingSwot(false);
    setSwotData(null);
  };

  const averageScore = items.length ? items.reduce((sum, item) => sum + (Number(item.weightedScore) || 0), 0) / items.length : 0;
  const convertedCount = items.filter(item => item.status === "CONVERTED_TO_PROJECT").length;

  return (
    <div className="workspace-page animate-enter opportunity-studio">
      <SectionHeader eyebrow="Ideazione e valutazione" title="Opportunità" description="Individua possibilità coerenti con il tuo profilo, valuta le ipotesi e trasforma quelle promettenti in progetti." icon={<Lightbulb size={20}/>} actions={<button onClick={generate} disabled={busy} className="topbar-create">{busy ? <Sparkles className="animate-spin" size={16}/> : <Sparkles size={16}/>}<span>{busy ? "Analisi in corso…" : "Genera opportunità"}</span></button>}/>
      <OpportunityIntelligencePanel />
      <section className="opportunity-studio-intro">
        <div className="opportunity-studio-copy"><span className="opportunity-studio-kicker"><Sparkles size={13}/> OPPORTUNITY INTELLIGENCE</span><h2>Le idee migliori meritano <span>un piano concreto.</span></h2><p>Esplora possibilità costruite sui tuoi segnali personali, confronta il loro potenziale e valida le ipotesi prima di investire tempo.</p></div>
        <div className="opportunity-studio-orbit" aria-hidden="true"><div/><div/><div/><Sparkles size={25}/></div>
      </section>
      <div className="opportunity-studio-stats">
        <div><span>OPPORTUNITÀ SALVATE</span><strong>{items.length}</strong><small>Idee nel tuo portafoglio</small></div>
        <div><span>PUNTEGGIO MEDIO</span><strong>{items.length ? averageScore.toFixed(1) : "—"}<i>/5</i></strong><small>Valutazione ponderata</small></div>
        <div><span>PASSATE ALL'AZIONE</span><strong>{convertedCount}</strong><small>Trasformate in progetti</small></div>
      </div>
      <div className="flex flex-col gap-5">

      {items.length === 0 && !busy && (
        <div className="opportunity-studio-empty"><div className="opportunity-studio-empty-icon"><Lightbulb size={24}/></div><h3>Il prossimo progetto potrebbe nascere qui.</h3><p>Analizza il tuo profilo per trovare opportunità che uniscono interessi, competenze e problemi concreti. Ogni proposta sarà valutabile prima di trasformarla in un progetto.</p><button onClick={generate} disabled={busy}><Sparkles size={15}/> Genera le prime opportunità <ArrowRight size={15}/></button></div>
      )}

      <div className="grid grid-cols-1 gap-5">
        {items.map((o) => {
          let scores: Record<string, number> = {};
          let mvp: string[] = [];
          try { scores = JSON.parse(o.scores || "{}"); } catch {}
          try { mvp = JSON.parse(o.mvpFeatures || "[]"); } catch {}
          return (
            <div key={o.id} className="opportunity-studio-card p-6 rounded-xl border glass-panel shadow-sm flex flex-col md:flex-row gap-6" style={{ borderColor: "var(--border)" }}>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-lg">{o.name}</h3>
                </div>
                <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>{o.description}</p>
                {Array.isArray(o.linkedSignals) && o.linkedSignals.length > 0 ? (
                  <div className="mb-4 rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
                    <div className="flex items-center gap-2 mb-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                      <ShieldAlert size={13} /> Segnali del tuo profilo alla base
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {o.linkedSignals.map((signal: { id: string; label: string; type: string }) => (
                        <span key={signal.id} className="rounded-full border px-2.5 py-1 text-[11px]" style={{ borderColor: "var(--border)", color: "var(--text)" }}>
                          {signal.label}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>Collegamenti basati su elementi dichiarati o confermati, non su ipotesi non revisionate.</p>
                  </div>
                ) : (
                  <div className="mb-4 rounded-xl border border-dashed p-3 text-[11px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
                    Nessun segnale personale collegato in modo verificabile a questa proposta. Considerala un'ipotesi da approfondire.
                  </div>
                )}
                <details className="mt-3 rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
                  <summary className="cursor-pointer text-xs font-semibold flex items-center justify-between gap-2">Dettagli, valutazione e analisi <span className="text-[10px] font-normal" style={{ color: "var(--text-muted)" }}>Apri quando serve</span></summary>
                  <div className="pt-4">
                {o.target && <p className="text-xs mb-2"><strong>Target:</strong> {o.target}</p>}
                {o.solution && <p className="text-xs mb-3"><strong>Soluzione:</strong> {o.solution}</p>}
                {o.mvpTimeWeeks && <p className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>MVP stimato: {o.mvpTimeWeeks} settimane · Difficoltà: {o.difficulty}/5</p>}
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  {Object.entries(scores).slice(0, 4).map(([k, v]) => (
                    <div key={k} className="p-2 rounded-lg border" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
                      <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "var(--text-muted)" }}>{k}</div>
                      <div className="font-semibold text-sm">{String(v)}<span className="text-xs opacity-50">/5</span></div>
                    </div>
                  ))}
                </div>
                {mvp.length > 0 && (
                  <div className="text-xs mb-4">
                    <span className="font-semibold block mb-1">Funzionalità MVP:</span>
                    <ul className="flex flex-wrap gap-2">
                      {mvp.map((m: string, i: number) => <li key={i} className="px-2 py-1 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">{m}</li>)}
                    </ul>
                  </div>
                )}
                
                <button type="button" onClick={() => analyzeSWOT(o.name + ": " + o.description)} disabled={loadingSwot} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors hover:bg-zinc-800" style={{ borderColor: "var(--border)" }}>
                  <Target size={14} className="text-orange-400" /> Analisi SWOT
                </button>
                  </div>
                </details>
              </div>

              <div className="md:w-48 flex flex-col justify-between border-t md:border-t-0 md:border-l pt-4 md:pt-0 md:pl-6" style={{ borderColor: "var(--border)" }}>
                <div className="opportunity-studio-score text-center md:text-right mb-4">
                  <div className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>PUNTEGGIO TOTALE</div>
                  <div className="text-4xl font-bold" style={{ color: "var(--accent)" }}>{o.weightedScore?.toFixed(1)}<span>/5</span></div><div className="opportunity-studio-score-track"><i style={{ width: `${Math.max(0, Math.min(100, (Number(o.weightedScore) || 0) / 5 * 100))}%` }}/></div>
                </div>
                {o.status !== "CONVERTED_TO_PROJECT" ? (
                  <button type="button" onClick={() => convert(o.id)} disabled={convertingId !== null} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-colors hover:bg-indigo-500 hover:text-white" style={{ borderColor: "var(--accent)", color: "var(--accent)" }}>
                    {convertingId === o.id ? "Creazione…" : "Trasforma"} <ArrowRight size={16} />
                  </button>
                ) : (
                  <div className="text-center text-xs font-semibold px-3 py-2 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">Già convertita</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {validationData && (
        <div className="fixed inset-0 z-[110] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onClick={closeValidation}>
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 glass-panel" style={{ borderColor: "var(--border)" }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div><div className="text-xs uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Opportunity validation</div><h2 className="text-xl font-bold mt-1">Verifica dell'opportunità</h2></div>
              <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: validationData.verdict === "PROMISING" ? "rgba(16,185,129,.14)" : "rgba(245,158,11,.14)", color: validationData.verdict === "PROMISING" ? "#10b981" : "#f59e0b" }}>{validationData.verdict === "PROMISING" ? "Segnali promettenti" : validationData.verdict === "WEAK_SIGNAL" ? "Segnali deboli" : "Da validare"}</span>
            </div>
            <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--text-muted)" }}>{validationData.executiveSummary}</p>
            <div className="rounded-xl border p-3 mb-5 text-xs" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>{validationData.caveat}</div>
            <h3 className="font-semibold text-sm mb-2">Assunzioni da verificare</h3>
            <div className="space-y-2 mb-5">{validationData.assumptions?.map((item: any, i: number) => <div key={i} className="rounded-xl border p-3" style={{ borderColor: "var(--border)" }}><div className="flex items-center justify-between gap-2 text-xs font-semibold"><span>{item.statement}</span><span style={{ color: item.risk === "HIGH" ? "#ef4444" : item.risk === "MEDIUM" ? "#f59e0b" : "#10b981" }}>{item.risk}</span></div><p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>Test: {item.test}</p></div>)}</div>
            <h3 className="font-semibold text-sm mb-2">Esperimenti consigliati</h3>
            <div className="grid gap-2 md:grid-cols-2 mb-5">{validationData.experiments?.map((item: any, i: number) => <div key={i} className="rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}><div className="font-semibold text-xs">{item.name}</div><p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>{item.method}</p><p className="text-xs mt-2"><strong>Successo:</strong> {item.successMetric}</p><p className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>Durata stimata: {item.estimatedDays} giorni</p></div>)}</div>
            {!!validationData.competitorSignals?.length && <><h3 className="font-semibold text-sm mb-2">Segnali competitivi</h3><ul className="list-disc pl-5 space-y-1 text-xs mb-4">{validationData.competitorSignals.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul></>}
            {!!validationData.sources?.length && <><h3 className="font-semibold text-sm mb-2">Fonti consultate</h3><ul className="space-y-1 text-xs mb-4">{validationData.sources.map((source: any, i: number) => <li key={i}><a href={source.url} target="_blank" rel="noreferrer" className="underline" style={{ color: "var(--accent)" }}>{source.title}</a></li>)}</ul></>}
            <div className="rounded-xl p-4 mb-5" style={{ background: "var(--surface-soft)" }}><div className="text-[10px] uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>Prossima mossa</div><p className="text-sm font-medium">{validationData.nextStep}</p></div>
            <button onClick={() => setValidationData(null)} className="w-full rounded-xl border py-2 text-sm" style={{ borderColor: "var(--border)" }}>Chiudi analisi</button>
          </div>
        </div>
      )}
      </div>
      {/* MODAL SWOT */}
      {(swotData || loadingSwot) && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={closeSwot}>
          <div className="w-full max-w-2xl rounded-xl border shadow-2xl p-6 glass-panel animate-enter" style={{ borderColor: "var(--border)" }} onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><ShieldAlert className="text-orange-500"/> Analisi SWOT</h2>
            {loadingSwot ? <div className="text-center py-10 animate-pulse">L'AI sta analizzando l'idea...</div> : (
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <h3 className="font-bold text-emerald-400 mb-2">Strengths (Forze)</h3>
                  <ul className="list-disc list-inside text-sm">{swotData.strengths?.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul>
                </div>
                <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
                  <h3 className="font-bold text-red-400 mb-2">Weaknesses (Debolezze)</h3>
                  <ul className="list-disc list-inside text-sm">{swotData.weaknesses?.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul>
                </div>
                <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <h3 className="font-bold text-blue-400 mb-2">Opportunities (Opportunità)</h3>
                  <ul className="list-disc list-inside text-sm">{swotData.opportunities?.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul>
                </div>
                <div className="p-4 rounded-lg bg-orange-500/10 border border-orange-500/20">
                  <h3 className="font-bold text-orange-400 mb-2">Threats (Minacce)</h3>
                  <ul className="list-disc list-inside text-sm">{swotData.threats?.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul>
                </div>
              </div>
            )}
            <button onClick={closeSwot} className="mt-6 w-full py-2 rounded-lg border font-medium hover:bg-zinc-800" style={{ borderColor: "var(--border)" }}>Chiudi</button>
          </div>
        </div>
      )}
    </div>
  );
}