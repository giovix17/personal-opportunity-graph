"use client";

import { useState } from "react";
import { Calendar, Clock, Sparkles, Zap, Coffee, Brain, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

type PlanBlock = {
  start: string;
  end: string;
  durationMinutes: number;
  title: string;
  reason: string;
  kind: "FOCUS" | "BREAK";
};
type PlannerData = {
  schedule: PlanBlock[];
  totalMinutes: number;
  focusMinutes: number;
  availableMinutes: number;
  source: "AI" | "GROUNDED_FALLBACK";
};

export function Planner() {
  const [hours, setHours] = useState("4");
  const [startTime, setStartTime] = useState("09:00");
  const [energy, setEnergy] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");
  const [data, setData] = useState<PlannerData | null>(null);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    const availableHours = Number(hours);
    if (!Number.isFinite(availableHours) || availableHours < 0.5 || availableHours > 16) {
      toast.error("Inserisci da 0,5 a 16 ore disponibili.");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours: availableHours, startTime, energy }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Pianificazione non riuscita.");
      setData(d.planner);
      toast.success("La tua agenda è pronta.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante la pianificazione.");
    } finally { setBusy(false); }
  };

  const formatMinutes = (value: number) => {
    const h = Math.floor(value / 60);
    const m = value % 60;
    return h ? `${h}h ${m ? m + "m" : ""}` : `${m} min`;
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 animate-enter">
      <section className="overflow-hidden rounded-[26px] border glass-panel" style={{ borderColor: "var(--border)" }}>
        <div className="p-6 md:p-7" style={{ background: "linear-gradient(125deg, rgba(99,102,241,.13), rgba(34,211,238,.055))" }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em]" style={{ color: "var(--accent)" }}><Sparkles size={15}/> Daily execution engine</div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">Progetta una giornata sostenibile.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>Un piano realistico costruito sulle attività e sui progetti che hai già registrato. Scegli tempo, inizio ed energia: il sistema organizzerà blocchi di lavoro e pause.</p>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-3 md:p-6">
          <label className="flex flex-col gap-2 text-xs font-semibold">Tempo disponibile
            <div className="flex items-center gap-2 rounded-xl border px-3" style={{ background: "var(--bg)", borderColor: "var(--border)" }}><Clock size={15} style={{ color: "var(--text-muted)"}}/><input type="number" min="0.5" max="16" step="0.5" value={hours} onChange={e => setHours(e.target.value)} className="w-full bg-transparent py-3 text-sm outline-none"/></div>
          </label>
          <label className="flex flex-col gap-2 text-xs font-semibold">Inizio
            <div className="flex items-center gap-2 rounded-xl border px-3" style={{ background: "var(--bg)", borderColor: "var(--border)" }}><Calendar size={15} style={{ color: "var(--text-muted)"}}/><input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="w-full bg-transparent py-3 text-sm outline-none"/></div>
          </label>
          <label className="flex flex-col gap-2 text-xs font-semibold">Energia attuale
            <select value={energy} onChange={e => setEnergy(e.target.value as typeof energy)} className="rounded-xl border px-3 py-3 text-sm outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
              <option value="HIGH">Alta · lavoro profondo</option>
              <option value="MEDIUM">Media · ritmo equilibrato</option>
              <option value="LOW">Bassa · attività leggere</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 md:px-6" style={{ borderColor: "var(--border)" }}>
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Nessuna attività viene modificata o completata automaticamente.</p>
          <button onClick={generate} disabled={busy} className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}><Sparkles size={15}/>{busy ? "Costruzione del piano…" : "Genera la mia agenda"}</button>
        </div>
      </section>

      {data && <section className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--card)" }}><div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Tempo pianificato</div><div className="mt-1 text-2xl font-semibold tabular-nums">{formatMinutes(data.totalMinutes)}</div></div>
          <div className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--card)" }}><div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Focus effettivo</div><div className="mt-1 text-2xl font-semibold tabular-nums">{formatMinutes(data.focusMinutes)}</div></div>
          <div className="col-span-2 rounded-2xl border p-4 md:col-span-1" style={{ borderColor: "var(--border)", background: "var(--card)" }}><div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Origine del piano</div><div className="mt-2 flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={15} className="text-emerald-500"/>{data.source === "AI" ? "AI contestuale" : "Priorità basate sui dati"}</div></div>
        </div>
        <div className="space-y-3">
          {data.schedule.map((block, index) => <article key={index} className="flex gap-3 rounded-2xl border p-4 md:gap-5 md:p-5" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
            <div className="w-[76px] shrink-0 pt-0.5 text-xs font-semibold tabular-nums" style={{ color: "var(--accent)" }}><div>{block.start}</div><div className="my-1 h-4 w-px ml-2" style={{ background: "var(--border)" }}/><div>{block.end}</div></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wider" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{block.kind === "BREAK" ? "Pausa" : "Focus"}</span><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{block.durationMinutes} min</span></div>
              <h3 className="mt-2 text-sm font-semibold">{block.kind === "BREAK" ? <Coffee size={14} className="mr-2 inline"/> : <Brain size={14} className="mr-2 inline"/>}{block.title}</h3>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{block.reason}</p>
            </div>
          </article>)}
        </div>
        <div className="flex items-start gap-2 rounded-xl border p-4 text-xs leading-relaxed" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}><Zap size={15} className="mt-0.5 shrink-0" style={{ color: "var(--accent)"}}/>Il piano è una proposta flessibile, non un vincolo. Se il livello di energia cambia, riduci un blocco o sposta la priorità: la continuità conta più della perfezione.</div>
        <button onClick={generate} disabled={busy} className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--accent)" }}><RefreshCw size={13}/>{busy ? "Aggiornamento…" : "Rigenera agenda"}</button>
      </section>}
    </div>
  );
}
