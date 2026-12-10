"use client";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Plus, Sparkles, Wand2, Search, AlertCircle, Save, Trash2, GraduationCap } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "sonner";

export function Thesis() {
  const [sections, setSections] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState<any>(null);
  const [aiResult, setAiResult] = useState("");
  const [busyAI, setBusyAI] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const loadRequestRef = useRef(0);
  const aiRequestRef = useRef(0);
  const activeSectionIdRef = useRef<string | null>(null);

  const load = async () => {
    const requestId = ++loadRequestRef.current;
    try {
      const response = await fetch("/api/thesis", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Sezioni tesi non disponibili.");
      if (requestId === loadRequestRef.current) setSections(Array.isArray(data.items) ? data.items : []);
    } catch (error) {
      if (requestId === loadRequestRef.current) toast.error(error instanceof Error ? error.message : "Errore nel caricamento della tesi.");
    }
  };
  useEffect(() => { void load(); return () => { loadRequestRef.current += 1; aiRequestRef.current += 1; }; }, []);

  const addSection = async () => {
    if (!newTitle.trim() || adding) return;
    setAdding(true);
    try {
      const response = await fetch("/api/thesis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: newTitle.trim(), order: sections.length }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Creazione non riuscita");
      setNewTitle(""); await load(); toast.success("Sezione aggiunta.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante la creazione."); }
    finally { setAdding(false); }
  };

  const saveContent = async () => {
    if (!activeSection || saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/thesis", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: activeSection.id, content: activeSection.content }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito");
      toast.success("Testo salvato."); await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante il salvataggio."); }
    finally { setSaving(false); }
  };

  const deleteSection = async (id: string, e: any) => {
    e.stopPropagation();
    if (deletingId || !confirm("Eliminare questo paragrafo?")) return;
    setDeletingId(id);
    try {
      const response = await fetch("/api/thesis", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Eliminazione non riuscita.");
      setSections(current => current.filter(section => section.id !== id));
      if (activeSectionIdRef.current === id) {
        activeSectionIdRef.current = null;
        aiRequestRef.current += 1;
        setActiveSection(null);
        setAiResult("");
        setBusyAI(false);
      }
      toast.success("Sezione eliminata.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante l'eliminazione.");
    } finally {
      setDeletingId(null);
    }
  };

  const runAI = async (action: string) => {
    if (!activeSection) return toast.error("Seleziona un paragrafo prima.");
    const sectionId = activeSection.id;
    const requestId = ++aiRequestRef.current;
    setBusyAI(true); setAiResult("");
    try {
      const r = await fetch("/api/thesis/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: activeSection.content, action, context: activeSection.title }) });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(d.error || "Analisi non riuscita.");
      if (requestId === aiRequestRef.current && activeSectionIdRef.current === sectionId) setAiResult(d.result);
    } catch (error) {
      if (requestId === aiRequestRef.current && activeSectionIdRef.current === sectionId) toast.error(error instanceof Error ? error.message : "Errore nell’assistenza AI.");
    } finally {
      if (requestId === aiRequestRef.current && activeSectionIdRef.current === sectionId) setBusyAI(false);
    }
  };

  return (
    <div className="workspace-page animate-enter">
      <SectionHeader eyebrow="Ricerca e scrittura" title="Tesi e ricerca" description="Organizza i capitoli, lavora sul testo e usa l’assistente come supporto critico. Le proposte AI restano bozze da verificare, non fonti accademiche." icon={<GraduationCap size={20}/>}/>
      <div className="thesis-layout">
      
      {/* SIDEBAR CAPITOLI */}
      <div className="w-72 flex flex-col gap-3 glass-panel rounded-xl border p-4" style={{ borderColor: "var(--border)" }}>
        <h2 className="font-bold flex items-center gap-2"><BookOpen size={18} className="text-indigo-500"/> Struttura Tesi</h2>
        <div className="flex gap-2">
          <input value={newTitle} onChange={e => setNewTitle(e.target.value)} maxLength={160} aria-label="Titolo della nuova sezione" placeholder="Es. 1.1 SD-Logic" className="flex-1 px-3 py-1.5 rounded-lg border outline-none text-xs" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
          <button onClick={addSection} disabled={adding || !newTitle.trim()} aria-label="Aggiungi sezione" className="p-2 rounded-lg text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><Plus size={16}/></button>
        </div>
        <div className="flex-1 overflow-auto space-y-1 mt-2">
          {sections.map(s => (
            <div key={s.id} onClick={() => { activeSectionIdRef.current = s.id; aiRequestRef.current += 1; setBusyAI(false); setActiveSection(s); setAiResult(""); }} className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer text-sm transition-colors ${activeSection?.id === s.id ? "bg-indigo-500/20 text-indigo-400 font-semibold" : "hover:bg-white/5"}`}>
              <span className="truncate pr-2">{s.title}</span>
              <button type="button" onClick={(e) => deleteSection(s.id, e)} disabled={deletingId === s.id} aria-label={"Elimina sezione " + s.title} className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-300"><Trash2 size={14}/></button>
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
              <button onClick={saveContent} disabled={saving} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}><Save size={16}/> {saving ? "Salvataggio…" : "Salva testo"}</button>
            </div>
            <textarea 
              value={activeSection.content} 
              onChange={e => setActiveSection({ ...activeSection, content: e.target.value })} 
              placeholder="Inizia a scrivere qui il tuo paragrafo..." 
              maxLength={200000}
              aria-label={"Testo del paragrafo " + activeSection.title}
              disabled={saving}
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
        <div aria-live="polite" className="flex-1 mt-2 rounded-lg border p-3 overflow-auto text-sm whitespace-pre-wrap" style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-muted)" }}>
          {busyAI ? <div className="animate-pulse text-center mt-10">L'AI sta analizzando...</div> : aiResult || "Seleziona un'azione per farti aiutare dall'AI."}
        </div>
      </div>

      </div>
    </div>
  );
}