"use client";
import { useState } from "react";
import { Target, TrendingUp, AlertTriangle, Crosshair, BarChart3 } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "sonner";

export function Market() {
  const [idea, setIdea] = useState("");
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const analyze = async () => {
    if (!idea) return toast.error("Inserisci un'idea da analizzare.");
    setBusy(true);
    const r = await fetch("/api/market", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea }) });
    const d = await r.json();
    if (d.error) toast.error(d.error); else setData(d.analysis);
    setBusy(false);
  };

  return (
    <div className="workspace-page animate-enter">
      <SectionHeader eyebrow="Ricerca e validazione" title="Analisi di mercato" description="Esamina un'idea dal punto di vista del cliente, del contesto competitivo e dei principali rischi." icon={<BarChart3 size={20}/>}/>
      <div className="flex flex-col gap-5">
      <div className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold mb-4 flex items-center gap-2"><Target className="text-indigo-500"/> Analisi di Mercato</h2>
        <div className="flex gap-2">
          <input value={idea} onChange={e => setIdea(e.target.value)} placeholder="Es. Un'app per gestire le spese di gruppo" className="flex-1 px-4 py-2 rounded-lg border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
          <button onClick={analyze} disabled={busy} className="px-5 py-2 rounded-lg font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}>{busy ? "Analisi..." : "Analizza"}</button>
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="col-span-full p-6 rounded-xl border bg-indigo-500/5" style={{ borderColor: "var(--border)" }}>
            <h3 className="font-bold mb-2">Executive Summary</h3>
            <p className="text-sm">{data.summary}</p>
          </div>
          <div className="p-6 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h3 className="font-bold mb-3 flex items-center gap-2"><Crosshair size={16} className="text-blue-500"/> Target</h3>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>{data.target}</p>
          </div>
          <div className="p-6 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h3 className="font-bold mb-3 flex items-center gap-2"><AlertTriangle size={16} className="text-orange-500"/> Competitor</h3>
            <ul className="list-disc list-inside text-sm" style={{ color: "var(--text-muted)" }}>{data.competitors?.map((c: string, i: number) => <li key={i}>{c}</li>)}</ul>
          </div>
          <div className="p-6 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h3 className="font-bold mb-3 flex items-center gap-2"><AlertTriangle size={16} className="text-red-500"/> Rischi</h3>
            <ul className="list-disc list-inside text-sm" style={{ color: "var(--text-muted)" }}>{data.risks?.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>
          </div>
          <div className="p-6 rounded-xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h3 className="font-bold mb-3 flex items-center gap-2"><TrendingUp size={16} className="text-emerald-500"/> Opportunità</h3>
            <ul className="list-disc list-inside text-sm" style={{ color: "var(--text-muted)" }}>{data.opportunities?.map((o: string, i: number) => <li key={i}>{o}</li>)}</ul>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}