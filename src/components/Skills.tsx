"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Radar as RadarIcon, Plus, ChevronDown } from "lucide-react";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from "recharts";
import { toast } from "sonner";

export function Skills() {
  const [skills, setSkills] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showRadar, setShowRadar] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<string[]>([]);
  const updatingSkillsRef = useRef(new Set<string>());

  const load = async () => { try { const r = await fetch("/api/skills", { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw new Error(d.error || "Competenze non disponibili."); setSkills(d.items || []); } catch (e) { toast.error(e instanceof Error ? e.message : "Errore nel caricamento."); } };
  useEffect(() => { load(); }, []);

  const updateLevel = async (id: string, level: number) => {
    if (updatingSkillsRef.current.has(id)) return;
    updatingSkillsRef.current.add(id);
    setUpdatingIds(current => [...current, id]);
    try {
      const r = await fetch("/api/skills", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, currentLevel: level }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Aggiornamento non riuscito.");
      setSkills(prev => prev.map(skill => skill.id === id ? { ...skill, currentLevel: level } : skill));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Errore aggiornamento."); }
    finally {
      updatingSkillsRef.current.delete(id);
      setUpdatingIds(current => current.filter(value => value !== id));
    }
  };

  const addSkill = async () => { if (!name.trim() || !category.trim() || saving) return; setSaving(true); try { const r = await fetch("/api/skills", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, category, currentLevel: 1, targetLevel: 4 }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || "Competenza non creata."); setSkills(prev => [...prev, d.skill].sort((a, b) => a.category.localeCompare(b.category))); setName(""); setCategory(""); toast.success("Competenza aggiunta."); } catch (e) { toast.error(e instanceof Error ? e.message : "Errore nel salvataggio."); } finally { setSaving(false); } };

  const radarData = skills.map(s => ({ subject: s.name, A: s.currentLevel, fullMark: 5 }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-enter">
<div className="lg:col-span-3 flex flex-wrap items-center justify-between gap-2"><div className="text-sm" style={{ color: "var(--text-muted)" }}>{skills.length} competenze monitorate · livelli da 1 a 5</div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setShowRadar(value => !value)} className="px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><RadarIcon size={14}/>{showRadar ? "Nascondi radar" : "Mostra radar"}</button><button type="button" onClick={() => setShowAddForm(value => !value)} className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-white" style={{ background: "var(--accent)" }}><Plus size={14}/>{showAddForm ? "Chiudi" : "Aggiungi competenza"}<ChevronDown size={13} className={showAddForm ? "rotate-180" : ""}/></button></div></div>{showAddForm && <div className="lg:col-span-3 p-4 rounded-xl border flex flex-wrap gap-2" style={{ background: "var(--card)", borderColor: "var(--border)" }}><input value={name} onChange={e => setName(e.target.value)} aria-label="Nome competenza" placeholder="Nome competenza (es. Excel)" maxLength={80} className="flex-1 min-w-[150px] px-3 py-2 rounded-lg border text-sm" style={{ background: "var(--bg)", borderColor: "var(--border)" }} /><input value={category} onChange={e => setCategory(e.target.value)} aria-label="Categoria competenza" placeholder="Categoria (es. Data)" maxLength={60} className="flex-1 min-w-[120px] px-3 py-2 rounded-lg border text-sm" style={{ background: "var(--bg)", borderColor: "var(--border)" }} /><button onClick={addSkill} disabled={saving || !name.trim() || !category.trim()} className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{saving ? "Salvataggio..." : "Salva competenza"}</button></div>}
            <div className="lg:col-span-2 rounded-xl border overflow-hidden glass-panel" style={{ borderColor: "var(--border)" }}>
        <table className="w-full text-sm text-left">
          <thead className="border-b bg-black/20" style={{ borderColor: "var(--border)" }}>
            <tr><th className="px-6 py-4 font-semibold text-zinc-400">Competenza</th><th className="px-6 py-4 font-semibold text-zinc-400">Categoria</th><th className="px-6 py-4 font-semibold text-zinc-400">Livello</th><th className="px-6 py-4 font-semibold text-zinc-400">Target</th></tr>
          </thead>
          <tbody>
            {skills.length === 0 && <tr><td colSpan={4} className="px-6 py-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>Non hai ancora registrato competenze. Aggiungine una per iniziare a monitorare la crescita.</td></tr>}
            {skills.map((s) => (
              <tr key={s.id} className="border-b last:border-0 hover:bg-white/5" style={{ borderColor: "var(--border)" }}>
                <td className="px-6 py-4 font-medium">{s.name}</td>
                <td className="px-6 py-4"><span className="text-xs px-2 py-1 rounded bg-zinc-800 text-zinc-300">{s.category}</span></td>
                <td className="px-6 py-4">
                  <div className="flex gap-1" role="group" aria-label={"Livello di " + s.name}>
                    {[1, 2, 3, 4, 5].map(lvl => (
                      <button key={lvl} type="button" disabled={updatingIds.includes(s.id)} aria-label={"Imposta livello " + lvl + " per " + s.name} aria-pressed={s.currentLevel === lvl} onClick={() => updateLevel(s.id, lvl)} className="disabled:opacity-40">
                        {lvl <= s.currentLevel ? <CheckCircle2 size={18} className="text-indigo-500" /> : <Circle size={18} className="text-zinc-600" />}
                      </button>
                    ))}
                  </div>
                </td>
                <td className="px-6 py-4 text-indigo-400 font-medium">{s.targetLevel} / 5</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {showRadar && skills.length > 0 && <div className="lg:col-span-1 p-6 rounded-xl border glass-panel flex flex-col items-center justify-center" style={{ borderColor: "var(--border)" }}>
        <h3 className="font-bold mb-4 flex items-center gap-2"><RadarIcon size={18} className="text-indigo-500"/> Skill Radar</h3>
        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
              <PolarGrid stroke="#3f3f46" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <PolarRadiusAxis angle={30} domain={[0, 5]} tick={{ fill: '#52525b' }} />
              <Radar name="Livello" dataKey="A" stroke="#6366f1" fill="#6366f1" fillOpacity={0.5} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>}
    </div>
  );
}