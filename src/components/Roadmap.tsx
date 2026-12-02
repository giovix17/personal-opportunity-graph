"use client";
import { useEffect, useState } from "react";
import { Rocket, GraduationCap, CalendarDays } from "lucide-react";

export function Roadmap() {
  const [data, setData] = useState<any>({ projects: [], learning: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/roadmap").then(r => r.json()).then(d => { setData(d); setLoading(false); });
  }, []);

  if (loading) return <div className="p-10 text-center animate-pulse">Caricamento Roadmap...</div>;

  const allItems = [
    ...data.projects.map((p: any) => ({ ...p, type: "PROJECT", icon: Rocket, color: "text-orange-400" })),
    ...data.learning.map((s: any) => ({ ...s, name: s.name, type: "SKILL", icon: GraduationCap, color: "text-emerald-400" }))
  ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return (
    <div className="max-w-4xl mx-auto animate-enter">
      <div className="mb-8 p-6 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
        <h2 className="text-xl font-bold flex items-center gap-2 mb-2"><CalendarDays className="text-indigo-500"/> La tua Roadmap Personale</h2>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>Una vista cronologica dei tuoi progetti e delle competenze che stai sviluppando.</p>
      </div>

      <div className="relative border-l-2 ml-4 md:ml-8 space-y-8 pb-10" style={{ borderColor: "var(--border)" }}>
        {allItems.map((item, i) => {
          const Icon = item.icon;
          return (
            <div key={i} className="relative pl-8">
              <div className="absolute -left-[17px] top-1 w-8 h-8 rounded-full border-4 flex items-center justify-center bg-[var(--card)]" style={{ borderColor: "var(--border)" }}>
                <Icon size={14} className={item.color} />
              </div>
              <div className="p-5 rounded-xl border shadow-sm glass-panel" style={{ borderColor: "var(--border)" }}>
                <div className="flex justify-between items-start mb-2">
                  <div className="font-bold text-lg">{item.name}</div>
                  <div className="text-xs font-mono px-2 py-1 rounded bg-zinc-800 text-zinc-400">{new Date(item.createdAt).toLocaleDateString()}</div>
                </div>
                <p className="text-sm mb-3" style={{ color: "var(--text-muted)" }}>{item.description || (item.type === "SKILL" ? `Obiettivo: Livello ${item.targetLevel}` : "Nessuna descrizione")}</p>
                <div className="text-[10px] uppercase font-bold px-2 py-1 rounded bg-indigo-500/10 text-indigo-400 inline-block">{item.type}</div>
              </div>
            </div>
          );
        })}
        {allItems.length === 0 && <div className="pl-8 text-sm" style={{ color: "var(--text-muted)" }}>Nessun elemento nella roadmap. Inizia creando un progetto!</div>}
      </div>
    </div>
  );
}