"use client";
import { useState } from "react";
import { Calendar, Clock, Sparkles } from "lucide-react";
import { toast } from "sonner";

export function Planner() {
  const [hours, setHours] = useState("4");
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    const availableHours = Number(hours);
    if (!Number.isFinite(availableHours) || availableHours < 0.5 || availableHours > 16) {
      toast.error("Inserisci da 0,5 a 16 ore disponibili.");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/planner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hours: availableHours }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Pianificazione non riuscita.");
      setData(d.planner);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante la pianificazione.");
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-6 animate-enter">
      <div className="p-6 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
        <h2 className="font-bold text-xl mb-2 flex items-center gap-2"><Calendar className="text-indigo-500"/> Pianificatore Intelligente</h2>
        <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Quante ore libere hai oggi? L'AI creerà l'agenda perfetta basata sui tuoi obiettivi.</p>
        <div className="flex gap-2">
          <input type="number" min="0.5" max="16" step="0.5" value={hours} onChange={e => setHours(e.target.value)} className="w-24 px-3 py-2 rounded-lg border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
          <span className="py-2 text-sm" style={{ color: "var(--text-muted)" }}>ore disponibili</span>
          <button onClick={generate} disabled={busy} className="ml-auto px-5 py-2 rounded-lg font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}>{busy ? "Pianificazione..." : "Genera Agenda"}</button>
        </div>
      </div>

      {data && (
        <div className="space-y-4">
          {data.schedule?.map((block: any, i: number) => (
            <div key={i} className="p-4 rounded-xl border flex gap-4 glass-panel" style={{ borderColor: "var(--border)" }}>
              <div className="w-28 shrink-0 font-mono text-sm font-bold text-indigo-400 flex items-center gap-1"><Clock size={14}/> {block.time}</div>
              <div>
                <div className="font-semibold">{block.task}</div>
                <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{block.reason}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}