"use client";
import { useState, useEffect } from "react";
import { Brain, Trash2, Send, Sparkles, Lightbulb, FlaskConical } from "lucide-react";
import { toast } from "sonner";

type Analysis = {
  summary: string; problem: string; potentialUsers: string;
  assumptions: string[]; nextExperiment: string; verdict: "EXPLORE" | "REFINE" | "PARK";
};

export function Incubator() {
  const [ideas, setIdeas] = useState<any[]>([]);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analysisTitle, setAnalysisTitle] = useState("");
  const [sendingToGraph, setSendingToGraph] = useState(false);
  const [sentToGraph, setSentToGraph] = useState(false);

  const load = async () => {
    try {
      const response = await fetch("/api/ideas", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setIdeas(Array.isArray(data.ideas) ? data.ideas : []);
    } catch {
      toast.error("Non è stato possibile caricare le idee.");
    }
  };
  useEffect(() => { void load(); }, []);

  const save = async () => {
    const value = content.trim();
    if (!value) return;
    setBusy(true);
    try {
      const response = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: value }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito.");
      setContent("");
      await load();
      toast.success("Idea salvata nell'incubatore.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante il salvataggio.");
    } finally { setBusy(false); }
  };

  const analyze = async (idea: any) => {
    setAnalyzingId(idea.id);
    setAnalysis(null);
    setSentToGraph(false);
    try {
      const response = await fetch("/api/ideas/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: idea.content }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Analisi non riuscita.");
      setAnalysis(data.analysis);
      setAnalysisTitle(idea.content.slice(0, 100));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile analizzare l'idea.");
    } finally { setAnalyzingId(null); }
  };

  const sendToGraph = async () => {
    if (!analysis || !analysisTitle || sendingToGraph || sentToGraph) return;
    setSendingToGraph(true);
    try {
      const response = await fetch("/api/graph", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "CURIOSITY", label: analysisTitle.slice(0, 160), description: "Analisi AI: " + analysis.summary + " Primo esperimento: " + analysis.nextExperiment }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Non e possibile aggiungere l idea al grafo.");
      setSentToGraph(true);
      toast.success("Idea collegata al tuo profilo: ora può contribuire alla scoperta di opportunità.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante il collegamento.");
    } finally { setSendingToGraph(false); }
  };
  const remove = async (id: string) => {
    try {
      const response = await fetch("/api/ideas", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error();
      setIdeas(prev => prev.filter(idea => idea.id !== id));
      toast.success("Idea eliminata.");
    } catch { toast.error("Non è stato possibile eliminare l'idea."); }
  };

  const verdictLabel = analysis?.verdict === "EXPLORE" ? "Da esplorare" : analysis?.verdict === "REFINE" ? "Da affinare" : "Da conservare per dopo";

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-6 animate-enter">
      <div className="p-6 rounded-xl border shadow-sm glass-panel" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold text-lg mb-2 flex items-center gap-2"><Brain className="text-indigo-500"/> Idea Incubator</h2>
        <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Cattura i pensieri senza interrompere il flusso creativo. Quando vuoi, l'AI ti aiuta a chiarire problema, utenti e primo esperimento.</p>
        <textarea value={content} onChange={e => setContent(e.target.value)} maxLength={5000} placeholder="Annota un'intuizione, un problema che hai notato o un'idea da esplorare..." rows={4} className="w-full p-4 rounded-lg text-sm border outline-none resize-none mb-3" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>{content.length}/5000</span>
          <button onClick={save} disabled={busy || !content.trim()} className="px-5 py-2 rounded-lg font-medium text-white flex items-center gap-2 shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Salvataggio…" : <><Send size={16}/> Salva idea</>}</button>
        </div>
      </div>

      {analysis && (
        <div className="p-6 rounded-xl border glass-panel space-y-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-start justify-between gap-3">
            <div><div className="text-xs uppercase tracking-wide mb-1" style={{ color: "var(--text-muted)" }}>Analisi AI · {analysisTitle}</div><h3 className="font-bold text-lg flex items-center gap-2"><Sparkles size={18} className="text-indigo-400"/> Valutazione dell'idea</h3></div>
            <span className="text-xs px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400">{verdictLabel}</span>
          </div>
          <p className="text-sm">{analysis.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg" style={{ background: "var(--bg)" }}><div className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>Problema da verificare</div><p className="text-sm">{analysis.problem}</p></div>
            <div className="p-3 rounded-lg" style={{ background: "var(--bg)" }}><div className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>Possibili utenti</div><p className="text-sm">{analysis.potentialUsers}</p></div>
          </div>
          <div><div className="text-xs font-semibold mb-2" style={{ color: "var(--text-muted)" }}>Assunzioni ancora da verificare</div><ul className="list-disc pl-5 space-y-1 text-sm">{analysis.assumptions.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
          <div className="p-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5"><div className="flex items-center gap-2 font-semibold text-sm text-emerald-400 mb-1"><FlaskConical size={16}/> Primo esperimento consigliato</div><p className="text-sm">{analysis.nextExperiment}</p></div>
          <div className="flex flex-wrap gap-2"><button onClick={sendToGraph} disabled={sendingToGraph || sentToGraph} className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{sendingToGraph ? "Collegamento..." : sentToGraph ? "Già aggiunta al Grafo" : "Aggiungi al profilo e al Grafo"}</button><button onClick={() => setAnalysis(null)} className="px-4 py-2 rounded-lg text-sm border" style={{ borderColor: "var(--border)" }}>Chiudi analisi</button></div>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="font-semibold">Idee raccolte</h3><span className="text-xs" style={{ color: "var(--text-muted)" }}>{ideas.length} idee</span></div>
        {ideas.map(idea => (
          <div key={idea.id} className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-start justify-between gap-3 group" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-sm whitespace-pre-wrap flex-1 min-w-0">{idea.content}</p>
            <div className="flex items-center gap-2 shrink-0">
              <button onClick={() => analyze(idea)} disabled={!!analyzingId} className="text-xs px-3 py-2 rounded-lg border flex items-center gap-1.5 hover:border-indigo-400 disabled:opacity-50" style={{ borderColor: "var(--border)" }}>{analyzingId === idea.id ? <Sparkles size={14} className="animate-spin"/> : <Lightbulb size={14}/>} Valuta</button>
              <button onClick={() => remove(idea.id)} aria-label="Elimina idea" className="text-zinc-500 hover:text-red-500 p-2"><Trash2 size={16}/></button>
            </div>
          </div>
        ))}
        {ideas.length === 0 && <div className="text-sm text-center py-8" style={{ color: "var(--text-muted)" }}>Le idee che salvi appariranno qui.</div>}
      </div>
    </div>
  );
}
