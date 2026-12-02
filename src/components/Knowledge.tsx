"use client";
import { useEffect, useState } from "react";
import { Plus, FileText, Search, Sparkles, Tag } from "lucide-react";
import { toast } from "sonner";

export function Knowledge() {
  const [notes, setNotes] = useState<any[]>([]);
  const [title, setTitle] = useState(""); const [content, setContent] = useState("");
  const [searchQuery, setSearchQuery] = useState(""); const [searchResults, setSearchResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = () => fetch("/api/notes").then(r => r.json()).then(d => { setNotes(d.items || []); setSearchResults([]); });
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!title || !content) return toast.error("Titolo e contenuto obbligatori");
    setLoading(true);
    await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, content }) });
    setTitle(""); setContent(""); load(); setLoading(false); toast.success("Nota salvata con Auto-Tagging AI!");
  };

  const semanticSearch = async () => {
    if (!searchQuery) return load();
    setLoading(true);
    const r = await fetch("/api/notes/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: searchQuery }) });
    const d = await r.json(); setSearchResults(d.results || []); setLoading(false);
  };

  const displayNotes = searchQuery && searchResults.length > 0 ? searchResults : (searchQuery && searchResults.length === 0 ? [] : notes);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-enter">
      <div className="md:col-span-1 p-6 rounded-xl border flex flex-col gap-4 glass-panel" style={{ borderColor: "var(--border)" }}>
        <h3 className="font-semibold flex items-center gap-2"><Plus size={18} /> Nuova Nota</h3>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Titolo..." className="px-3 py-2 rounded-md text-sm border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
        <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Scrivi qui (l'AI genererà i tag automaticamente)..." rows={6} className="px-3 py-2 rounded-md text-sm border outline-none resize-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
        <button onClick={save} disabled={loading} className="px-4 py-2 rounded-md text-sm font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}>{loading ? "AI sta pensando..." : "Salva Nota"}</button>
      </div>
      
      <div className="md:col-span-2 flex flex-col gap-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-3 text-zinc-500" />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && semanticSearch()} placeholder="Cerca per concetto (es. 'strategie di marketing')..." className="w-full pl-9 pr-4 py-2 rounded-lg border outline-none text-sm glass-panel" style={{ borderColor: "var(--border)" }} />
          </div>
          <button onClick={semanticSearch} disabled={loading} className="px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm flex items-center gap-2" style={{ background: "var(--accent)" }}><Sparkles size={16}/> Cerca</button>
        </div>

        {displayNotes.map(n => (
          <div key={n.id} className="p-5 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 font-semibold"><FileText size={16} className="text-indigo-400" /> {n.title}</div>
              {n.tags && <div className="flex gap-1">{n.tags.split(" ").map((t: string, i: number) => <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 flex items-center gap-1"><Tag size={10}/> {t}</span>)}</div>}
            </div>
            <p className="text-sm whitespace-pre-wrap" style={{ color: "var(--text-muted)" }}>{n.content}</p>
            {n.score && <div className="mt-2 text-xs font-mono text-emerald-500">Rilevanza Semantica: {(n.score * 100).toFixed(1)}%</div>}
          </div>
        ))}
        {displayNotes.length === 0 && <div className="text-sm text-center py-10" style={{ color: "var(--text-muted)" }}>Nessun risultato trovato.</div>}
      </div>
    </div>
  );
}