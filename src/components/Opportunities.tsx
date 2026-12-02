"use client";
import { useEffect, useState } from "react";
import { Sparkles, ArrowRight, Target, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

export function Opportunities() {
  const [items, setItems] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [swotData, setSwotData] = useState<any>(null);
  const [loadingSwot, setLoadingSwot] = useState(false);

  const load = async () => {
    const r = await fetch("/api/opportunities");
    const d = await r.json();
    setItems(d.items || []);
  };
  useEffect(() => { load(); }, []);

  const generate = async () => {
    setBusy(true);
    const r = await fetch("/api/opportunities", { method: "POST" });
    const d = await r.json();
    if (d.error) toast.error("Errore: " + d.error);
    await load(); setBusy(false);
  };

  const convert = async (id: string) => {
    await fetch("/api/opportunities/convert", { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ opportunityId: id }) });
    toast.success("Progetto creato! Vai nella sezione Projects.");
    load();
  };

  const analyzeSWOT = async (idea: string) => {
    setLoadingSwot(true); setSwotData(null);
    const r = await fetch("/api/opportunities/swot", { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ idea }) });
    const d = await r.json();
    if (d.error) toast.error(d.error); else setSwotData(d.swot);
    setLoadingSwot(false);
  };

  return (
    <div className="flex flex-col gap-6 animate-enter">
      <button onClick={generate} disabled={busy} className="self-start flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white shadow-sm transition-all hover:opacity-90 disabled:opacity-50" style={{ background: "var(--accent)" }}>
        {busy ? <Sparkles className="animate-spin" size={18} /> : <Sparkles size={18} />}
        {busy ? "Generazione in corso..." : "Genera Opportunità con AI"}
      </button>

      {items.length === 0 && !busy && (
        <div className="p-8 text-center rounded-xl border border-dashed text-sm glass-panel" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>Nessuna opportunità generata. Clicca il pulsante in alto per far analizzare il tuo profilo all'AI.</div>
      )}

      <div className="grid grid-cols-1 gap-5">
        {items.map((o) => {
          const scores = JSON.parse(o.scores || "{}");
          const mvp = JSON.parse(o.mvpFeatures || "[]");
          return (
            <div key={o.id} className="p-6 rounded-xl border glass-panel shadow-sm flex flex-col md:flex-row gap-6" style={{ borderColor: "var(--border)" }}>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-lg">{o.name}</h3>
                </div>
                <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>{o.description}</p>
                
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
                
                <button onClick={() => analyzeSWOT(o.name + ": " + o.description)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors hover:bg-zinc-800" style={{ borderColor: "var(--border)" }}>
                  <Target size={14} className="text-orange-400" /> Analisi SWOT
                </button>
              </div>

              <div className="md:w-48 flex flex-col justify-between border-t md:border-t-0 md:border-l pt-4 md:pt-0 md:pl-6" style={{ borderColor: "var(--border)" }}>
                <div className="text-center md:text-right mb-4">
                  <div className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>PUNTEGGIO TOTALE</div>
                  <div className="text-4xl font-bold" style={{ color: "var(--accent)" }}>{o.weightedScore?.toFixed(1)}</div>
                </div>
                {o.status !== "CONVERTED_TO_PROJECT" ? (
                  <button onClick={() => convert(o.id)} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-colors hover:bg-indigo-500 hover:text-white" style={{ borderColor: "var(--accent)", color: "var(--accent)" }}>
                    Trasforma <ArrowRight size={16} />
                  </button>
                ) : (
                  <div className="text-center text-xs font-semibold px-3 py-2 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">Già convertita</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL SWOT */}
      {(swotData || loadingSwot) && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => { setSwotData(null); setLoadingSwot(false); }}>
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
            <button onClick={() => setSwotData(null)} className="mt-6 w-full py-2 rounded-lg border font-medium hover:bg-zinc-800" style={{ borderColor: "var(--border)" }}>Chiudi</button>
          </div>
        </div>
      )}
    </div>
  );
}