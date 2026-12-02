"use client";
import { useState, useEffect } from "react";
import { Brain, Trash2, Send } from "lucide-react";
import { toast } from "sonner";

export function Incubator() {
  const [ideas, setIdeas] = useState<any[]>([]);
  const [content, setContent] = useState("");

  const load = () => fetch("/api/ideas").then(r => r.json()).then(d => setIdeas(d.ideas || []));
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!content.trim()) return;
    await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }) });
    setContent(""); load(); toast.success("Idea salvata nell'incubatore");
  };

  const remove = async (id: string) => {
    await fetch("/api/ideas", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    load();
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-6">
      <div className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold text-lg mb-2 flex items-center gap-2"><Brain className="text-indigo-500"/> Idea Incubator</h2>
        <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Scarica qui i tuoi pensieri grezzi senza filtri. Nessuna AI, nessuna categorizzazione, solo flusso creativo puro.</p>
        <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Scrivi la tua idea pazza qui..." rows={4} className="w-full p-4 rounded-lg text-sm border outline-none resize-none mb-3" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
        <button onClick={save} className="px-5 py-2 rounded-lg font-medium text-white flex items-center gap-2 shadow-sm" style={{ background: "var(--accent)" }}><Send size={16}/> Incubata</button>
      </div>

      <div className="space-y-3">
        {ideas.map(idea => (
          <div key={idea.id} className="p-4 rounded-xl border flex justify-between items-start group" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-sm whitespace-pre-wrap">{idea.content}</p>
            <button onClick={() => remove(idea.id)} className="text-zinc-500 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"><Trash2 size={16}/></button>
          </div>
        ))}
      </div>
    </div>
  );
}