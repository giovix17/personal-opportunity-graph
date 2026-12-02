"use client";
import { useEffect, useState } from "react";
import { Code, CheckCircle, Lightbulb } from "lucide-react";
import { toast } from "sonner";

const COLUMNS = [
  { id: "IDEA", label: "Idea", icon: Lightbulb, color: "text-yellow-400" },
  { id: "RESEARCH", label: "Research", icon: Code, color: "text-blue-400" },
  { id: "DEVELOPMENT", label: "Development", icon: Code, color: "text-orange-400" },
  { id: "COMPLETED", label: "Completed", icon: CheckCircle, color: "text-emerald-400" }
];

export function Projects() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const load = () => fetch("/api/projects").then(r => r.json()).then(d => { setItems(d.items || []); setLoading(false); });
  useEffect(() => { load(); }, []);

  const updateStatus = async (id: string, status: string) => {
    await fetch("/api/projects", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    load(); toast.success("Stato aggiornato");
  };

  const showBlueprint = (p: any) => {
    if (!p.blueprint) return alert("Nessun piano generato per questo progetto.");
    try {
      const b = JSON.parse(p.blueprint);
      alert(`PIANO PER ${p.name}:\n\nTECH STACK:\n${b.techStack?.join(", ")}\n\nMILESTONES:\n${b.milestones?.join("\n")}\n\nRISCHI:\n${b.risks?.join("\n")}`);
    } catch { alert("Errore nel formato del piano."); }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full items-start">
        {COLUMNS.map(col => (
          <div key={col.id} className="rounded-xl border flex flex-col gap-3 p-3 h-full animate-pulse" style={{ background: "var(--bg)", borderColor: "var(--border)", minHeight: "500px" }}>
            <div className="h-6 bg-zinc-700/50 rounded w-1/2 mb-2"></div>
            <div className="h-28 bg-[var(--card)] rounded-lg border" style={{ borderColor: "var(--border)" }}></div>
            <div className="h-28 bg-[var(--card)] rounded-lg border" style={{ borderColor: "var(--border)" }}></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full items-start">
      {COLUMNS.map(col => {
        const Icon = col.icon;
        const colProjects = items.filter(p => p.status === col.id || (col.id === "IDEA" && !COLUMNS.find(c => c.id === p.status)));
        return (
          <div key={col.id} className="rounded-xl border flex flex-col gap-3 p-3 h-full" style={{ background: "var(--bg)", borderColor: "var(--border)", minHeight: "500px" }}>
            <h3 className="font-bold flex items-center gap-2 px-1 text-sm"><Icon size={16} className={col.color}/> {col.label} ({colProjects.length})</h3>
            {colProjects.map(p => (
              <div key={p.id} className="p-4 rounded-lg border shadow-sm cursor-pointer hover:shadow-md transition-all" style={{ background: "var(--card)", borderColor: "var(--border)" }} onClick={() => showBlueprint(p)}>
                <div className="font-semibold text-sm mb-1">{p.name}</div>
                <div className="text-xs mb-3 line-clamp-2" style={{ color: "var(--text-muted)" }}>{p.description}</div>
                <select value={p.status} onClick={e => e.stopPropagation()} onChange={(e) => updateStatus(p.id, e.target.value)} className="w-full text-xs font-semibold px-2 py-1.5 rounded border outline-none cursor-pointer" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
                  {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}