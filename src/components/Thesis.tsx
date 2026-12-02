"use client";
import { useEffect, useState } from "react";
import { BookOpen, Plus, Sparkles, Wand2, Search, AlertCircle, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

export function Thesis() {
  const [sections, setSections] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState<any>(null);
  const [aiResult, setAiResult] = useState("");
  const [busyAI, setBusyAI] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const load = () => fetch("/api/thesis").then(r => r.json()).then(d => setSections(d.items || []));
  useEffect(() => { load(); }, []);

  const addSection = async () => {
    if (!newTitle) return;
    await fetch("/api/thesis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: newTitle, order: sections.length }) });
    setNewTitle(""); load();
  };

  const saveContent = async () => {
    if (!activeSection) return;
    await fetch("/api/thesis", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: activeSection.id, content: activeSection.content }) });
    toast.success("Testo salvato!"); load();
  };

  const deleteSection = async (id: string, e: any) => {
    e.stopPropagation();
    if (!confirm("Eliminare questo paragrafo?")) return;
    await fetch("/api/thesis", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (activeSection?.id === id) setActiveSection(null);
    load();
  };

  const runAI = async (action: string) => {
    if (!activeSection) return toast.error("Seleziona un paragrafo prima.");
    setBusyAI(true); setAiResult("");
    const r = await fetch("/api/thesis/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: activeSection.content, action, context: activeSection.title }) });
    const d = await r.json();
    if (d.error) toast.error(d.error); else setAiResult(d.result);
    setBusyAI(false);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4 animate-enter">
      
      {/* SIDEBAR CAPITOLI */}
      <div className="w-72 flex flex-col gap-3 glass-panel rounded-xl border p-4" style={{ borderColor: "var(--border)" }}>
        <h2 className="font-bold flex items-center gap-2"><BookOpen size={18} className="text-indigo-500"/> Struttura Tesi</h2>
        <div className="flex gap-2">
          <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Es. 1.1 SD-Logic" className="flex-1 px-3 py-1.5 rounded-lg border outline-none text-xs" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
          <button onClick={addSection} className="p-1.5 rounded-lg text-white" style={{ background: "var(--accent)" }}><Plus size={16}/></button>
        </div>
        <div className="flex-1 overflow-auto space-y-1 mt-2">
          {sections.map(s => (
            <div key={s.id} onClick={() => { setActiveSection(s); setAiResult(""); }} className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer text-sm transition-colors ${activeSection?.id === s.id ? "bg-indigo-500/20 text-indigo-400 font-semibold" : "hover:bg-white/5"}`}>
              <span className="truncate pr-2">{s.title}</span>
              <button onClick={(e) => deleteSection(s.id, e)} className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-300"><Trash2 size={14}/></button>
            </div>
          ))}
        </div>
      </div>

      {/* EDITOR CENTRALE */}
      <div className="flex-1 flex flex-col gap-3">
        {activeSection ? (
          <>
            <div className="flex justify-between items-center px-2">
              <h2 className="text-lg font-bold">{activeSection.title}</h2>
              <button onClick={saveContent} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}><Save size={16}/> Salva Testo</button>
            </div>
            <textarea 
              value={activeSection.content} 
              onChange={e => setActiveSection({ ...activeSection, content: e.target.value })} 
              placeholder="Inizia a scrivere qui il tuo paragrafo..." 
              className="flex-1 p-6 rounded-xl border outline-none resize-none text-sm leading-relaxed glass-panel" 
              style={{ borderColor: "var(--border)" }} 
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed text-sm" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
            <BookOpen size={48} className="mb-4 opacity-20" />
            Seleziona un capitolo a sinistra o creane uno nuovo per iniziare a scrivere.
          </div>
        )}
      </div>

      {/* ACADEMIC COPILOT */}
      <div className="w-80 flex flex-col gap-3 glass-panel rounded-xl border p-4" style={{ borderColor: "var(--border)" }}>
        <h2 className="font-bold flex items-center gap-2"><Sparkles size={18} className="text-emerald-400"/> Academic Copilot</h2>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => runAI("IDEAS")} disabled={busyAI} className="p-2 rounded-lg border text-xs font-medium hover:bg-white/5 flex flex-col items-center gap-1" style={{ borderColor: "var(--border)" }}><Wand2 size={16} className="text-purple-400"/> Idee</button>
          <button onClick={() => runAI("SOURCES")} disabled={busyAI} className="p-2 rounded-lg border text-xs font-medium hover:bg-white/5 flex flex-col items-center gap-1" style={{ borderColor: "var(--border)" }}><Search size={16} className="text-blue-400"/> Fonti</button>
          <button onClick={() => runAI("IMPROVE")} disabled={busyAI} className="p-2 rounded-lg border text-xs font-medium hover:bg-white/5 flex flex-col items-center gap-1" style={{ borderColor: "var(--border)" }}><Sparkles size={16} className="text-emerald-400"/> Migliora</button>
          <button onClick={() => runAI("CRITIQUE")} disabled={busyAI} className="p-2 rounded-lg border text-xs font-medium hover:bg-white/5 flex flex-col items-center gap-1" style={{ borderColor: "var(--border)" }}><AlertCircle size={16} className="text-orange-400"/> Critica</button>
        </div>
        <div className="flex-1 mt-2 rounded-lg border p-3 overflow-auto text-sm whitespace-pre-wrap" style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-muted)" }}>
          {busyAI ? <div className="animate-pulse text-center mt-10">L'AI sta analizzando...</div> : aiResult || "Seleziona un'azione per farti aiutare dall'AI."}
        </div>
      </div>

    </div>
  );
}