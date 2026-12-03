"use client";
import { useState, useEffect } from "react";
import { Sparkles, CheckCircle2, ArrowRight, TrendingUp, LineChart as LineChartIcon } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "sonner";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export function Insights() {
  const [report, setReport] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [snapshots, setSnapshots] = useState<any[]>([]);

  const loadSnapshots = () => fetch("/api/snapshot").then(r => r.json()).then(d => setSnapshots(d.snapshots || []));
  useEffect(() => { loadSnapshots(); }, []);

  const generate = async () => {
    setBusy(true);
    const r = await fetch("/api/insights", { method: "POST" });
    const d = await r.json();
    if (d.error) toast.error(d.error); else setReport(d.report);
    setBusy(false);
  };

  const saveSnapshot = async () => {
    await fetch("/api/snapshot", { method: "POST" });
    loadSnapshots(); toast.success("Snapshot salvato! Traccia la tua crescita.");
  };

  const chartData = snapshots.map(s => ({
    data: new Date(s.createdAt).toLocaleDateString(),
    Nodi: s.nodes, Progetti: s.projects, Idee: s.opportunities
  }));

  return (
    <div className="workspace-page animate-enter">
      <SectionHeader eyebrow="Misurazione e riflessione" title="Progressi e insight" description="Osserva l’evoluzione del tuo spazio personale, salva punti di controllo e ricava indicazioni per le prossime decisioni." icon={<LineChartIcon size={20}/>}/>
      <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 p-6 rounded-xl border shadow-sm glass-panel" style={{ borderColor: "var(--border)" }}>
          <h2 className="text-xl font-bold mb-2 flex items-center gap-2"><Sparkles className="text-indigo-500"/> Personal Evolution Report</h2>
          <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>L'AI analizzerà il tuo profilo attuale per capire come stai crescendo.</p>
          <div className="flex gap-2">
            <button onClick={generate} disabled={busy} className="px-6 py-2.5 rounded-lg font-medium text-white shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Analisi..." : "Genera Report Mensile"}</button>
            <button onClick={saveSnapshot} className="px-6 py-2.5 rounded-lg font-medium border hover:bg-zinc-800" style={{ borderColor: "var(--border)" }}>Salva Snapshot di Oggi</button>
          </div>
        </div>

        <div className="md:col-span-1 p-6 rounded-xl border glass-panel h-80 flex flex-col" style={{ borderColor: "var(--border)" }}>
          <h3 className="font-bold mb-4 flex items-center gap-2 text-sm"><TrendingUp size={16} className="text-emerald-500"/> Crescita nel Tempo</h3>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="data" tick={{ fontSize: 10, fill: '#a1a1aa' }} />
                <YAxis tick={{ fontSize: 10, fill: '#a1a1aa' }} />
                <Tooltip contentStyle={{ background: "#18181b", borderColor: "#27272a", borderRadius: 8, fontSize: 12 }} />
                <Line type="monotone" dataKey="Nodi" stroke="#6366f1" strokeWidth={2} />
                <Line type="monotone" dataKey="Progetti" stroke="#f59e0b" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          ) : <div className="text-xs text-center m-auto" style={{ color: "var(--text-muted)" }}>Salva uno snapshot per iniziare a tracciare.</div>}
        </div>
      </div>

      {report && (
        <div className="grid gap-6">
          <div className="p-6 rounded-xl border bg-indigo-500/5 glass-panel" style={{ borderColor: "var(--border)" }}>
            <h3 className="font-bold text-lg mb-2 flex items-center gap-2"><CheckCircle2 className="text-indigo-400"/> Cosa ho scoperto</h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{report.discovered}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl border bg-emerald-500/5 glass-panel" style={{ borderColor: "var(--border)" }}>
              <h3 className="font-bold text-lg mb-2 flex items-center gap-2"><CheckCircle2 className="text-emerald-400"/> Cosa sto imparando</h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{report.learned}</p>
            </div>
            <div className="p-6 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
              <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><ArrowRight className="text-orange-400"/> Prossimi Passi</h3>
              <ul className="space-y-2">
                {report.next_steps?.map((s: string, i: number) => (<li key={i} className="flex gap-2 text-sm p-2 rounded-lg border bg-zinc-900/50" style={{ borderColor: "var(--border)" }}><span className="font-bold text-indigo-500">{i+1}.</span> {s}</li>))}
              </ul>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}