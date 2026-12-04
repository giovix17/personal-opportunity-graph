"use client";
import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { SkillRoadmap } from "@/components/SkillRoadmap";
import { toast } from "sonner";

export function Learning() {
  const [goal, setGoal] = useState("");
  const [path, setPath] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    if (!goal.trim() || busy) return toast.error("Inserisci un obiettivo di apprendimento.");
    setBusy(true);
    try {
      const r = await fetch("/api/learning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ goal: goal.trim() }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Percorso non disponibile.");
      setPath(Array.isArray(d.path) ? d.path : []);
      toast.success("Percorso di apprendimento creato.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante la generazione del percorso.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      <SkillRoadmap />
      <div className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold mb-2 flex items-center gap-2"><GraduationCap className="text-indigo-500"/> Crea il tuo percorso</h2>
        <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Dimmi cosa vuoi imparare e l'AI creerà un piano d'azione passo-passo.</p>
        <div className="flex gap-2">
          <input value={goal} onChange={e => setGoal(e.target.value)} placeholder="Es. Padroneggiare Python per Data Analysis" className="flex-1 px-4 py-2 rounded-lg border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
          <button onClick={generate} disabled={busy} className="px-5 py-2 rounded-lg font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}>{busy ? "Generazione..." : "Genera Percorso"}</button>
        </div>
      </div>

      {path.length > 0 && (
        <div className="space-y-4">
          {path.map((step, i) => (
            <div key={i} className="p-5 rounded-xl border shadow-sm flex gap-4" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-white shrink-0" style={{ background: "var(--accent)" }}>{step.step}</div>
              <div>
                <h3 className="font-bold text-lg">{step.title}</h3>
                <p className="text-sm mt-1 mb-3" style={{ color: "var(--text-muted)" }}>{step.description}</p>
                <div className="flex flex-wrap gap-2">
                  {step.resources?.map((r: string, j: number) => (
                    <span key={j} className="text-xs px-2 py-1 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">{r}</span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}