"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, Circle, Radar as RadarIcon } from "lucide-react";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from "recharts";

export function Skills() {
  const [skills, setSkills] = useState<any[]>([]);

  const load = () => fetch("/api/skills").then(r => r.json()).then(d => setSkills(d.items || []));
  useEffect(() => { load(); }, []);

  const updateLevel = async (id: string, level: number) => {
    await fetch("/api/skills", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, currentLevel: level }) });
    load();
  };

  const radarData = skills.map(s => ({ subject: s.name, A: s.currentLevel, fullMark: 5 }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-enter">
      <div className="lg:col-span-2 rounded-xl border overflow-hidden glass-panel" style={{ borderColor: "var(--border)" }}>
        <table className="w-full text-sm text-left">
          <thead className="border-b bg-black/20" style={{ borderColor: "var(--border)" }}>
            <tr><th className="px-6 py-4 font-semibold text-zinc-400">Competenza</th><th className="px-6 py-4 font-semibold text-zinc-400">Categoria</th><th className="px-6 py-4 font-semibold text-zinc-400">Livello</th><th className="px-6 py-4 font-semibold text-zinc-400">Target</th></tr>
          </thead>
          <tbody>
            {skills.map((s) => (
              <tr key={s.id} className="border-b last:border-0 hover:bg-white/5" style={{ borderColor: "var(--border)" }}>
                <td className="px-6 py-4 font-medium">{s.name}</td>
                <td className="px-6 py-4"><span className="text-xs px-2 py-1 rounded bg-zinc-800 text-zinc-300">{s.category}</span></td>
                <td className="px-6 py-4">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(lvl => (
                      <button key={lvl} onClick={() => updateLevel(s.id, lvl)}>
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
      
      <div className="lg:col-span-1 p-6 rounded-xl border glass-panel flex flex-col items-center justify-center" style={{ borderColor: "var(--border)" }}>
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
      </div>
    </div>
  );
}